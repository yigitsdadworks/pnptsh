/**
 * @panoptesh/contracts — Single Canonical 20-Department Directory
 *
 * Authoritative mapping of Department Numbers 1..20 matching ROLE_CATALOGUE
 * (`@panoptesh/kernel`) and SCREEN_CATALOGUE (`@panoptesh/contracts`).
 *
 * All repositories, routers, ticket dispatchers, and UI selectors MUST reference
 * `CANONICAL_DEPARTMENT_DIRECTORY` or `OPERATIONAL_TICKET_DEPARTMENTS` rather than
 * maintaining ad-hoc local department maps.
 */

export const CANONICAL_DEPARTMENT_DIRECTORY: Readonly<Record<number, string>> = Object.freeze({
  1: 'Executive & Governance (GM/EAM)',
  2: 'Revenue & Yield Management',
  3: 'Reservations & Call Center (CRO)',
  4: 'Sales, B2B & MICE',
  5: 'Front Office & Reception',
  6: 'Guest Relations & Concierge',
  7: 'Housekeeping & Laundry',
  8: 'Technical Services & CMMS',
  9: 'F&B Outlets & Room Service',
  10: 'Culinary & Kitchens',
  11: 'Thermal Spa & Wellness',
  12: 'Medical FTR Clinic',
  13: 'Recreation & Kids Club',
  14: 'Procurement & WMS',
  15: 'Devremülk Sales & HOA',
  16: 'Operational Finance & Accounting',
  17: 'Human Resources & Lojman',
  18: 'Guest SuperApp (Digital Channel)',
  19: 'Campus Security & Infirmary',
  20: 'Digital, Web & Marketing',
});

/**
 * All 19 operational staff departments eligible for internal service ticket routing
 * (excludes Department 18 — Guest SuperApp digital channel).
 */
export const OPERATIONAL_TICKET_DEPARTMENTS: Readonly<Record<number, string>> = Object.freeze(
  Object.fromEntries(
    Object.entries(CANONICAL_DEPARTMENT_DIRECTORY).filter(([deptNo]) => Number(deptNo) !== 18),
  ),
);
