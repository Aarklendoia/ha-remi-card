/**
 * Programmes skipped on public holidays: the card keeps them in one automation per Remi, which asks a Workday
 * sensor every noon whether tomorrow is a working day, then switches them off for a day off and back on otherwise.
 */

/** The automation's config id, from the Remi's device id. */
export const daysOffId = (device: string) => `remi_card_days_off_${device.replace(/[^a-zA-Z0-9_]/g, "_")}`;

/** When the automation looks at tomorrow: after the mornings, before the evenings. */
export const CHECK_AT = "12:00:00";

export interface DaysOff {
  /** The Workday binary sensor. */
  workday: string;
  /** The programmes' switches. */
  programmes: string[];
}

/** The automation for these programmes. */
export function daysOffAutomation(d: DaysOff, alias: string, description: string) {
  const all = "{{ programmes }}";
  return {
    alias,
    description,
    triggers: [{ trigger: "time", at: CHECK_AT }],
    conditions: [],
    variables: { programmes: [...d.programmes].sort() },
    actions: [
      {
        action: "workday.check_date",
        target: { entity_id: d.workday },
        data: { check_date: "{{ (now() + timedelta(days=1)).date() }}" },
        response_variable: "tomorrow",
      },
      {
        if: [{ condition: "template", value_template: `{{ tomorrow['${d.workday}'].workday }}` }],
        then: [{ action: "switch.turn_on", target: { entity_id: all } }],
        else: [{ action: "switch.turn_off", target: { entity_id: all } }],
      },
    ],
    mode: "single",
  };
}

/** The sensor and programmes of an automation the card wrote, or nothing if it is not one. */
export function readDaysOff(config: any): DaysOff | undefined {
  const programmes = config?.variables?.programmes;
  const workday = config?.actions?.[0]?.target?.entity_id;
  if (!Array.isArray(programmes) || typeof workday !== "string") return undefined;
  return { workday, programmes: programmes.filter((p: unknown): p is string => typeof p === "string") };
}

/** The list with one programme added or taken off. */
export const withProgramme = (list: string[], programme: string, on: boolean) =>
  on ? [...new Set([...list, programme])].sort() : list.filter((p) => p !== programme);
