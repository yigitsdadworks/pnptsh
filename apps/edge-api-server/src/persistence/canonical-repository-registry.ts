/**
 * @panoptesh/edge-api-server — Canonical PostgreSQL OLTP Repository Registry
 *
 * Exposes all 12 strictly parameterized Canonical*Repository classes bound to
 * the shared PostgresPoolSqlDriver so gateway routes and domain router handlers
 * execute normalized `public.*` OLTP queries directly against PostgreSQL 17.11.
 */

import {
  getSharedPostgresPoolDriver,
  type PostgresPoolSqlDriver,
  CanonicalUnitRepository,
  CanonicalReservationRepository,
  CanonicalFolioLedgerRepository,
  CanonicalNightAuditRepository,
  CanonicalOperationsRepository,
  CanonicalFnbSpaRepository,
  CanonicalTimeshareRepository,
  CanonicalOutboxRepository,
  CanonicalRevenueB2bBanquetRepository,
  CanonicalGuestExperienceHkRepository,
  CanonicalEngineeringSpaWellnessRepository,
  CanonicalHrSecurityB2bRepository,
  FacilityTopologyRepository,
  DynamicDomainTableRepository,
} from '@panoptesh/db';

export interface CanonicalRepositoryBundle {
  readonly units: CanonicalUnitRepository;
  readonly reservations: CanonicalReservationRepository;
  readonly folioLedger: CanonicalFolioLedgerRepository;
  readonly nightAudit: CanonicalNightAuditRepository;
  readonly operations: CanonicalOperationsRepository;
  readonly fnbSpa: CanonicalFnbSpaRepository;
  readonly timeshare: CanonicalTimeshareRepository;
  readonly outbox: CanonicalOutboxRepository;
  readonly revenueB2bBanquet: CanonicalRevenueB2bBanquetRepository;
  readonly guestExperienceHk: CanonicalGuestExperienceHkRepository;
  readonly engineeringSpaWellness: CanonicalEngineeringSpaWellnessRepository;
  readonly hrSecurityB2b: CanonicalHrSecurityB2bRepository;
  readonly facilityTopology: FacilityTopologyRepository;
  readonly dynamicDomain: DynamicDomainTableRepository;
}

export function createCanonicalRepositoryBundle(
  driver: PostgresPoolSqlDriver = getSharedPostgresPoolDriver(),
): CanonicalRepositoryBundle {
  return {
    units: new CanonicalUnitRepository(driver),
    reservations: new CanonicalReservationRepository(driver),
    folioLedger: new CanonicalFolioLedgerRepository(driver),
    nightAudit: new CanonicalNightAuditRepository(driver),
    operations: new CanonicalOperationsRepository(driver),
    fnbSpa: new CanonicalFnbSpaRepository(driver),
    timeshare: new CanonicalTimeshareRepository(driver),
    outbox: new CanonicalOutboxRepository(driver),
    revenueB2bBanquet: new CanonicalRevenueB2bBanquetRepository(driver),
    guestExperienceHk: new CanonicalGuestExperienceHkRepository(driver),
    engineeringSpaWellness: new CanonicalEngineeringSpaWellnessRepository(driver),
    hrSecurityB2b: new CanonicalHrSecurityB2bRepository(driver),
    facilityTopology: new FacilityTopologyRepository(driver),
    dynamicDomain: new DynamicDomainTableRepository(driver),
  };
}
