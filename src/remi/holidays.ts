/**
 * Public holidays. A Remi only knows days of the week, so the card keeps each programme's real week in one
 * automation per Remi. Every night just after midnight, and when Home Assistant starts, it asks a Workday sensor
 * whether today is a public holiday:
 * - a holiday: the programmes ticked "holiday" get today added to their days, the others lose it;
 * - any other day, or when the sensor is missing, unavailable or does not answer: every programme gets its real days.
 * The automation also owns each programme's on/off: a programme left with no day for today is switched off.
 */

/** Days as the integration counts them: 0 is Sunday. */
export type DayNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface HolidayProgramme {
  /** The alarm's id, for the integration's update_alarm. */
  event_id: string;
  /** Its switch, to read what the Remi has now. */
  switch: string;
  /** Its real days, outside holidays. */
  days: number[];
  /** It runs on public holidays. */
  holiday: boolean;
  /** Switched on by the user. */
  enabled: boolean;
}

export interface Holidays {
  workday: string;
  programmes: HolidayProgramme[];
}

/** The automation's config id, from the Remi's device id. */
export const holidaysId = (device: string) => `remi_card_holidays_${device.replace(/[^a-zA-Z0-9_]/g, "_")}`;

/** The automation of 2.2.0, which switched programmes off on holidays: the card removes it. */
export const daysOffId = (device: string) => `remi_card_days_off_${device.replace(/[^a-zA-Z0-9_]/g, "_")}`;

/** Today as the integration counts days. */
export const dayNumber = (t: Date) => t.getDay() as DayNumber;

/** The days a programme gets today: its own, or on a holiday with today added or taken off. */
export function repeatFor(p: Pick<HolidayProgramme, "days" | "holiday">, today: number, isHoliday: boolean) {
  const days = [...new Set(p.days)].sort();
  if (!isHoliday) return days;
  return p.holiday ? [...new Set([...days, today])].sort() : days.filter((d) => d !== today);
}

/** Whether a programme is on today: the user's choice, unless it is left with no day. */
export const onFor = (p: HolidayProgramme, today: number, isHoliday: boolean) => p.enabled && repeatFor(p, today, isHoliday).length > 0;

const NAMES = "['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']";

/** The automation. Its templates do what repeatFor and onFor do. */
export function holidaysAutomation(h: Holidays, alias: string, description: string) {
  const item = "repeat.item";
  const alarm = (data: Record<string, string>) => ({
    action: "urbanhello_remi_unofficial.update_alarm",
    data: { event_id: `{{ ${item}.event_id }}`, ...data },
    continue_on_error: true,
  });
  return {
    alias,
    description,
    triggers: [{ trigger: "time", at: "00:00:30" }, { trigger: "homeassistant", event: "start" }],
    conditions: [],
    variables: { workday: h.workday, programmes: [...h.programmes].sort((a, b) => a.event_id.localeCompare(b.event_id)) },
    actions: [
      // A missing sensor makes this fail: carry on, as on a working day.
      {
        action: "workday.check_date",
        target: { entity_id: "{{ workday }}" },
        data: { check_date: "{{ now().date() }}" },
        response_variable: "check",
        continue_on_error: true,
      },
      {
        variables: {
          today: "{{ now().isoweekday() % 7 }}",
          holiday: "{{ has_value(workday) and check is defined and ((check[workday] | default({})).workday | default(true)) == false }}",
        },
      },
      {
        repeat: {
          for_each: "{{ programmes }}",
          sequence: [
            {
              variables: {
                want: `{% set d = ${item}.days | unique | sort | list %}{% if not holiday %}{{ d }}{% elif ${item}.holiday %}{{ (d + [today]) | unique | sort | list }}{% else %}{{ d | reject('eq', today) | list }}{% endif %}`,
                on: `{{ ${item}.enabled and want | length > 0 }}`,
                // The days by name, as the switch shows them.
                names: `{% set ns = namespace(l=[]) %}{% for n in ${NAMES} %}{% if loop.index0 in want %}{% set ns.l = ns.l + [n] %}{% endif %}{% endfor %}{{ ns.l | sort }}`,
              },
            },
            {
              if: [{ condition: "template", value_template: `{{ has_value(${item}.switch) and want | length > 0 and names != ((state_attr(${item}.switch, 'recurrence') or []) | sort | list) }}` }],
              then: [alarm({ repeat: "{{ want }}" })],
            },
            {
              if: [{ condition: "template", value_template: `{{ has_value(${item}.switch) and on != is_state(${item}.switch, 'on') }}` }],
              then: [alarm({ enabled: "{{ on }}" })],
            },
          ],
        },
      },
    ],
    mode: "single",
  };
}

/** The sensor and programmes of an automation the card wrote, or nothing if it is not one. */
export function readHolidays(config: any): Holidays | undefined {
  const workday = config?.variables?.workday, list = config?.variables?.programmes;
  if (typeof workday !== "string" || !Array.isArray(list)) return undefined;
  const programmes = list
    .filter((p: any) => p && typeof p.event_id === "string" && typeof p.switch === "string" && Array.isArray(p.days))
    .map((p: any): HolidayProgramme => ({
      event_id: p.event_id, switch: p.switch, days: p.days.filter((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6),
      holiday: !!p.holiday, enabled: p.enabled !== false,
    }));
  return { workday, programmes };
}

/** A programme as the Remi has it now. */
export interface LiveProgramme { event_id: string; switch: string; days: number[]; enabled: boolean }

/**
 * The stored programmes brought in line with the Remi's: new ones come in with their days, and run on holidays
 * when they run on Sundays; deleted ones go. The stored days and on/off are the reference otherwise: the
 * automation sets them back each night, so a change made outside the card lasts until then.
 */
export function syncHolidays(stored: HolidayProgramme[], live: LiveProgramme[]): HolidayProgramme[] {
  return live
    .map((l) => {
      const s = stored.find((x) => x.event_id === l.event_id);
      return s ? { ...s, switch: l.switch } : { event_id: l.event_id, switch: l.switch, days: [...l.days].sort(), holiday: l.days.includes(0), enabled: l.enabled };
    })
    .sort((a, b) => a.event_id.localeCompare(b.event_id));
}
