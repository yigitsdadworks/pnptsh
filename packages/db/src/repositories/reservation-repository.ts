/**
 * @panoptesh/db — Canonical Reservation & Stay Occupant Repository
 * (`public.reservation_master`, `public.reservation_stay_occupant`)
 *
 * Enforces native PostgreSQL GiST exclusion constraint (`unit_stay_occupant_excl`,
 * SQLSTATE `23P01`) on overlapping unit stays without application-level mocks.
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface ReservationMasterRow {
  readonly reservation_id: string;
  readonly tenant_id: string;
  readonly pnr_code: string;
  readonly primary_profile_id: string;
  readonly assigned_unit_id: string | null;
  readonly channel_source_code: string;
  readonly arrival_date: string;
  readonly departure_date: string;
  readonly is_day_use_gunubirlik: boolean;
  readonly is_queue_room_waiting: boolean;
  readonly reservation_status: string;
  readonly created_at: string;
}

export interface StayOccupantRow {
  readonly stay_id: string;
  readonly tenant_id: string;
  readonly seller_vkn_id: string | null;
  readonly unit_id: string;
  readonly arrival_date: string;
  readonly departure_date: string;
  readonly reservation_id: string;
  readonly profile_id: string;
  readonly completed_months_at_ref: number;
  readonly target_folio_window_id: string;
  readonly kbs_arrival_status: string;
  readonly kbs_departure_status: string;
  readonly occupant_status: string;
}

export interface CreateReservationInput {
  readonly reservationId?: string;
  readonly pnrCode: string;
  readonly primaryProfileId: string;
  readonly assignedUnitId?: string | null;
  readonly channelSourceCode: string;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly isDayUseGunubirlik?: boolean;
  readonly isQueueRoomWaiting?: boolean;
  readonly reservationStatus?: string;
}

export interface AssignStayOccupantInput {
  readonly stayId?: string;
  readonly sellerVknId?: string | null;
  readonly unitId: string;
  readonly reservationId: string;
  readonly profileId: string;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly completedMonthsAtRef: number;
  readonly targetFolioWindowId: string;
  readonly kbsArrivalStatus?: string;
  readonly kbsDepartureStatus?: string;
  readonly occupantStatus?: string;
  readonly businessDate?: string | null;
}

export class CanonicalReservationRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listReservations(
    tenantId: string,
    limit = 200,
  ): Promise<ReservationMasterRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<ReservationMasterRow>(
        `SELECT reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
                channel_source_code, arrival_date::text, departure_date::text,
                is_day_use_gunubirlik, is_queue_room_waiting, reservation_status,
                created_at::text
         FROM public.reservation_master
         WHERE tenant_id = $1::uuid
         ORDER BY arrival_date DESC, created_at DESC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }

  public async createReservation(
    tenantId: string,
    input: CreateReservationInput,
  ): Promise<ReservationMasterRow> {
    const reservationId = input.reservationId ?? crypto.randomUUID();
    const holdToken = crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<ReservationMasterRow>(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           channel_source_code, arrival_date, departure_date,
           is_day_use_gunubirlik, is_queue_room_waiting, reservation_status,
           hold_generation_token, created_at
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           $6, $7::date, $8::date,
           $9, $10, $11,
           $12::uuid, NOW()
         )
         ON CONFLICT (reservation_id) DO UPDATE SET
           assigned_unit_id = EXCLUDED.assigned_unit_id,
           arrival_date = EXCLUDED.arrival_date,
           departure_date = EXCLUDED.departure_date,
           is_queue_room_waiting = EXCLUDED.is_queue_room_waiting,
           reservation_status = EXCLUDED.reservation_status
         RETURNING reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
                   channel_source_code, arrival_date::text, departure_date::text,
                   is_day_use_gunubirlik, is_queue_room_waiting, reservation_status,
                   created_at::text`,
        [
          reservationId,
          tenantId,
          input.pnrCode,
          input.primaryProfileId,
          input.assignedUnitId ?? null,
          input.channelSourceCode,
          input.arrivalDate,
          input.departureDate,
          input.isDayUseGunubirlik ?? false,
          input.isQueueRoomWaiting ?? false,
          input.reservationStatus ?? 'CONFIRMED',
          holdToken,
        ],
      );
      const row = res.rows[0];
      if (!row) {
        throw new Error(`Failed to persist reservation_master ${reservationId}`);
      }
      return row;
    });
  }

  /**
   * Inserts into `public.reservation_stay_occupant`. Overlapping unit stays
   * automatically fail with PostgreSQL SQLSTATE `23P01` (`unit_stay_occupant_excl`).
   */
  public async assignStayOccupant(
    tenantId: string,
    input: AssignStayOccupantInput,
  ): Promise<StayOccupantRow> {
    const stayId = input.stayId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<StayOccupantRow>(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, id, tenant_id, seller_vkn_id, unit_id,
           arrival_date, departure_date, reservation_id, profile_id,
           sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, age_discrepancy_flagged,
           target_folio_window_id, kbs_arrival_status, kbs_departure_status,
           occupant_status, business_date, created_at
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           $5::date, $6::date, $7::uuid, $8::uuid,
           $5::date, $6::date,
           $9, false,
           $10::uuid, $11, $12,
           $13, $14::date, NOW()
         )
         ON CONFLICT (stay_id) DO UPDATE SET
           occupant_status = EXCLUDED.occupant_status
         RETURNING stay_id, tenant_id, seller_vkn_id, unit_id,
                   arrival_date::text, departure_date::text, reservation_id, profile_id,
                   completed_months_at_ref, target_folio_window_id,
                   kbs_arrival_status, kbs_departure_status, occupant_status`,
        [
          stayId,
          tenantId,
          input.sellerVknId ?? null,
          input.unitId,
          input.arrivalDate,
          input.departureDate,
          input.reservationId,
          input.profileId,
          input.completedMonthsAtRef,
          input.targetFolioWindowId,
          input.kbsArrivalStatus ?? 'PENDING',
          input.kbsDepartureStatus ?? 'PENDING',
          input.occupantStatus ?? 'IN_HOUSE',
          input.businessDate ?? input.arrivalDate,
        ],
      );
      const row = res.rows[0];
      if (!row) {
        throw new Error(`Failed to persist reservation_stay_occupant ${stayId}`);
      }
      return row;
    });
  }

  public async listStayOccupants(
    tenantId: string,
    limit = 200,
  ): Promise<StayOccupantRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<StayOccupantRow>(
        `SELECT stay_id, tenant_id, seller_vkn_id, unit_id,
                arrival_date::text, departure_date::text, reservation_id, profile_id,
                completed_months_at_ref, target_folio_window_id,
                kbs_arrival_status, kbs_departure_status, occupant_status
         FROM public.reservation_stay_occupant
         WHERE tenant_id = $1::uuid
         ORDER BY arrival_date DESC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
