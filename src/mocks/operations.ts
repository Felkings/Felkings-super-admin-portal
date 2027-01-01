// Buses, crew, trips, bookings, customers and reviews. Changes last until the page is reloaded.
import { http } from "msw";
import type { BookingDetails, BookingStatus, Cancellation, Override } from "@/api/bookings";
import { baseUrl, type Money } from "@/api/client";
import type { CustomerDetails } from "@/api/customers";
import type { Bus, CrewMember, Suspension } from "@/api/fleet";
import type { Review } from "@/api/reviews";
import type { Settings } from "@/api/settings";
import type { TripDetails } from "@/api/trips";
import type { User } from "@/auth";
import { addDays, today } from "@/lib/dates";
import { rows as knownBookings } from "./data";
import { json, missing, problem, type Tools } from "./tools";

const HOUR = 3_600_000;
const ghs = (amount: number) => ({ amount, currency: "GHS" as const });

const companies = [
  { id: "vip", name: "VIP Jeoun Transport" },
  { id: "stc", name: "Intercity STC" },
  { id: "2m", name: "2M Express" },
  { id: "oa", name: "O.A. Travel & Tours" },
];
const routes = [
  { id: "rte_1", origin: "Accra", destination: "Kumasi", hours: 4.5, fare: 15_000 },
  { id: "rte_2", origin: "Kumasi", destination: "Accra", hours: 4.5, fare: 15_000 },
  { id: "rte_3", origin: "Accra", destination: "Takoradi", hours: 4, fare: 12_500 },
  { id: "rte_4", origin: "Accra", destination: "Cape Coast", hours: 2.5, fare: 8_000 },
  { id: "rte_5", origin: "Kumasi", destination: "Tamale", hours: 6, fare: 21_000 },
];
const people = [
  "Ama Owusu",
  "Kofi Mensah",
  "Esi Boateng",
  "Yaw Darko",
  "Abena Sarpong",
  "Kwame Asante",
  "Akosua Boadu",
  "Kojo Frimpong",
  "Efua Ansah",
  "Nana Quaye",
  "Selorm Agbeko",
  "Fati Mahama",
  "Ibrahim Alhassan",
  "Adjoa Nyarko",
  "Kwesi Appiah",
  "Daniel Tetteh",
  "Yaa Asantewaa",
  "Naa Lamptey",
  "Kweku Mensah",
  "Mariama Issah",
  "Joseph Addo",
  "Grace Ofori",
  "Samuel Osei",
  "Linda Amoah",
  "Prince Badu",
  "Hawa Seidu",
  "Michael Antwi",
  "Rita Donkor",
];
const at = <Item>(items: readonly Item[], index: number) => items[index % items.length] as Item;
const phone = (index: number) => `+23324${String(1_000_000 + index * 73_819).slice(0, 7)}`;

export function seed() {
  const now = Math.floor(Date.now() / HOUR) * HOUR;
  const iso = (time: number) => new Date(time).toISOString();
  const day = today();

  const buses: (Bus & Required<Pick<Bus, "documents" | "busType" | "capacity">>)[] = Array.from(
    { length: 32 },
    (_, i) => {
      const expired = i === 5;
      return {
        id: `bus_${i + 1}`,
        company: at(companies, i),
        registrationNumber: `G${at(["T", "R", "E", "N"], i)} ${1204 + i * 173}-${21 + (i % 5)}`,
        busType: at(["VIP", "Executive", "Standard"], i),
        capacity: at([36, 45, 50], i),
        status: i === 9 ? "suspended" : i === 14 ? "inactive" : "active",
        ...(i === 9 && { statusReason: "Roadworthy certificate expired" }),
        documents: [
          {
            type: "insurance",
            fileId: `ins_${i}`,
            expiresOn: addDays(day, 200 + i),
            state: "valid",
          },
          ...(i === 11
            ? []
            : [
                {
                  type: "roadworthy" as const,
                  fileId: `road_${i}`,
                  expiresOn: addDays(day, expired ? -12 : i === 2 ? 18 : 150 + i),
                  state: expired
                    ? ("expired" as const)
                    : i === 2
                      ? ("expiring" as const)
                      : ("valid" as const),
                },
              ]),
        ],
      };
    },
  );

  const crew: (CrewMember & Required<Pick<CrewMember, "documents">>)[] = Array.from(
    { length: 28 },
    (_, i) => {
      const driver = i % 3 !== 2;
      const state = i === 4 ? "expired" : i === 7 ? "expiring" : "valid";
      return {
        id: `crw_${i + 1}`,
        company: at(companies, i),
        role: driver ? "driver" : "staff",
        name: at(people, i + 5),
        phone: phone(i + 40),
        status: i === 12 ? "suspended" : "active",
        ...(i === 12 && { statusReason: "Dangerous driving reported by passengers" }),
        ...(driver && {
          licenceExpiry: addDays(
            day,
            state === "expired" ? -5 : state === "expiring" ? 21 : 300 + i,
          ),
        }),
        documents: [
          ...(driver ? [{ type: "licence" as const, fileId: `lic_${i}`, state } as const] : []),
          { type: "id", fileId: `id_${i}`, state: "valid" },
        ],
        upcomingTrips: i % 5,
      };
    },
  );

  const trips: (TripDetails & { capacity: number; fare: Money })[] = Array.from(
    { length: 48 },
    (_, i) => {
      // Every five hours, from about four days ago to six days ahead.
      const starts = now + (i - 19) * 5 * HOUR - 2 * HOUR;
      const { hours, fare, ...route } = at(routes, i);
      const company = at(companies, i);
      const bus = buses.filter((entry) => entry.company.id === company.id)[
        i % 5
      ] as (typeof buses)[number];
      const driver = crew.filter(
        (entry) => entry.company.id === company.id && entry.role === "driver",
      )[i % 3] as CrewMember;
      const late = i === 19 || i === 22 ? 60 : 0;
      const departsAt = starts + late * 60_000;
      const arrivesAt = departsAt + hours * HOUR;
      const status =
        i === 12 || i === 27
          ? "cancelled"
          : arrivesAt < Date.now()
            ? "completed"
            : departsAt < Date.now()
              ? "in_progress"
              : "scheduled";
      const sold = 12 + ((i * 7) % 20);
      return {
        id: `trp_${8800 + i}`,
        company,
        route,
        departsAt: iso(departsAt),
        arrivesAt: iso(arrivesAt),
        status,
        bus:
          i === 24
            ? null
            : { id: bus.id, registrationNumber: bus.registrationNumber, busType: bus.busType },
        driver: i === 30 ? null : { id: driver.id, name: driver.name, phone: driver.phone },
        staff: [],
        fare: ghs(fare),
        capacity: bus.capacity,
        sold,
        held: status === "scheduled" ? i % 3 : 0,
        blocked: i % 4,
        boarded: status === "completed" ? sold - 1 : status === "in_progress" ? sold : 0,
        openReports: late && status !== "completed" ? 1 : 0,
        ...(late && {
          delay: {
            minutes: late,
            reason: "Traffic",
            leaving: true,
            departsAt: iso(starts),
            arrivesAt: iso(starts + hours * HOUR),
          },
        }),
        ...(status === "in_progress" && {
          startedAt: iso(departsAt),
          position: { latitude: 6.1002, longitude: -0.6011, updatedAt: iso(Date.now() - 60_000) },
        }),
        ...(status === "completed" && { startedAt: iso(departsAt), endedAt: iso(arrivesAt) }),
        reports: late
          ? [
              {
                id: `rep_${i}`,
                kind: "delay",
                note: "Heavy traffic leaving the station",
                reportedBy: { id: driver.id, name: driver.name },
                createdAt: iso(starts - HOUR),
                status: status === "completed" ? "closed" : "open",
              },
            ]
          : [],
      };
    },
  );

  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const code = (i: number) =>
    `${2 + (i % 8)}${at([...letters], i * 5)}${2 + ((i * 3) % 8)}${at([...letters], i * 11 + 3)}`;
  const bookings: BookingDetails[] = Array.from({ length: 64 }, (_, i) => {
    const known = knownBookings[i];
    const wanted: BookingStatus | undefined = known?.[5];
    const fits = trips.filter(
      (trip) =>
        (!known ||
          (trip.company.name === known[2] &&
            `${trip.route.origin} to ${trip.route.destination}` === known[3])) &&
        (!wanted ||
          wanted === "cancelled" ||
          (wanted === "confirmed" ? trip.status === "scheduled" : trip.status === "completed")),
    );
    const trip = at(fits.length ? fits : trips, i * 7);
    const person = known ? people.indexOf(known[1]) : i % people.length;
    const seats = i % 6 === 5 ? 2 : 1;
    const paid = now - (i + 1) * 3 * HOUR;
    const status: BookingStatus =
      wanted ??
      (trip.status === "cancelled"
        ? "cancelled"
        : trip.status !== "completed"
          ? "confirmed"
          : i % 9 === 0
            ? "missed"
            : "completed");
    const total = ghs(known?.[4] ?? trip.fare.amount * seats);
    const refund = {
      id: `rfd_${i}`,
      amount: total,
      status: i > 40 ? ("refunded" as const) : ("processing" as const),
      createdAt: iso(paid + HOUR),
    };
    const short = (city: string) => city.slice(0, 3).toUpperCase();
    return {
      id: `bkg_${5500 + i}`,
      reference:
        known?.[0] ?? `${short(trip.route.origin)}-${short(trip.route.destination)}-${code(i)}`,
      company: trip.company,
      customer: { id: `usr_${person + 1}`, name: at(people, person), phone: phone(person) },
      trip: { id: trip.id, route: trip.route, departsAt: trip.departsAt },
      passengers: Array.from({ length: seats }, (_, seat) => ({
        name: at(people, person + seat),
        phone: phone(person + seat),
        seatId: trip.company.id === "oa" ? null : `${1 + (i % 11)}${at(["A", "B", "C"], i + seat)}`,
        boarded: status === "completed",
      })),
      boardingPoint: `${trip.route.origin} main station`,
      status,
      refundStatus: status === "cancelled" ? refund.status : "none",
      total,
      commission: ghs(Math.round(total.amount * (trip.company.id === "stc" ? 0.075 : 0.08))),
      paymentMethod: at(["mtn_momo", "card", "telecel_cash"], i),
      paidAt: iso(paid),
      payment: { reference: `pay_${(i * 7919 + 4096).toString(16)}` },
      refunds: status === "cancelled" ? [refund] : [],
      messages: [{ at: iso(paid + 60_000), channel: "sms", text: "Your ticket is booked." }],
      history: [
        { at: iso(paid), event: "paid", by: "customer" },
        ...(status === "cancelled"
          ? [{ at: iso(paid + HOUR), event: "cancelled", by: "customer" }]
          : []),
      ],
    };
  });

  const customers: Omit<CustomerDetails, "recentBookings" | "bookings">[] = people.map(
    (name, i) => ({
      id: `usr_${i + 1}`,
      name,
      phone: phone(i),
      email: i % 3 ? `${name.toLowerCase().replaceAll(" ", ".")}@example.com` : null,
      status: i === 11 ? "blocked" : i === 18 ? "suspended" : "active",
      statusReason:
        i === 11 ? "Repeated payment fraud" : i === 18 ? "Abusive to boarding staff" : null,
      until: i === 18 ? addDays(day, 20) : null,
      createdAt: iso(now - (400 - i * 9) * 24 * HOUR),
    }),
  );

  const comments = [
    "Clean bus, left on time.",
    "The air conditioning didn't work.",
    "Driver was very careful. Thank you!",
    "We waited an hour with no explanation.",
    "Comfortable seats and friendly staff.",
    null,
    "This driver is a useless idiot.",
  ];
  const reviews: Review[] = Array.from({ length: 21 }, (_, i) => {
    const trip = at(
      trips.filter((entry) => entry.status === "completed"),
      i * 3,
    );
    const [first = "", last = ""] = at(people, i).split(" ");
    return {
      id: `rev_${i + 1}`,
      tripId: trip.id,
      company: trip.company,
      route: `${trip.route.origin} to ${trip.route.destination}`,
      driver: trip.driver && { id: trip.driver.id, name: trip.driver.name },
      trip: at([5, 2, 5, 1, 4, 3, 1], i),
      driverRating: at([5, 4, 5, 2, 4, 3, 1], i),
      comment: at(comments, i),
      customerName: `${first} ${last[0]}.`,
      createdAt: iso(now - (i + 1) * 7 * HOUR),
      status: i === 13 ? "hidden" : "visible",
    };
  });

  const settings: Settings = {
    seatHoldMinutes: 10,
    maxSeatsPerBooking: 8,
    cancellationCutoffHours: 2,
    maintenanceMode: false,
    maintenanceMessage: "",
    appMinVersionIos: "1.0.0",
    appMinVersionAndroid: "1.0.0",
    defaultPolicy: {
      cancellation: [
        { hoursBefore: 24, refundPercent: 90 },
        { hoursBefore: 2, refundPercent: 50 },
      ],
      reschedule: { allowed: true, hoursBefore: 6, maxTimes: 1 },
    },
    refundApproval: "automatic",
    payoutSchedule: { every: "week", day: "tue" },
    support: {
      phone: "+233301234567",
      whatsapp: "+233241234567",
      email: "help@felkings.example",
    },
  };

  return { settings, buses, crew, trips, bookings, customers, reviews };
}

export type Database = ReturnType<typeof seed>;

export function createOperations(
  { account, guard, isAdmin, list, is, has, within, replies }: Tools,
  db: Database,
) {
  const documentsAre = (wanted: string, documents: { state: string }[], needed: number) =>
    !wanted ||
    (wanted === "missing"
      ? documents.length < needed
      : documents.some(({ state }) => state === wanted));

  /** Support agents see no money. */
  function showBooking(booking: BookingDetails, admin: boolean) {
    if (admin) return booking;
    const { total: _, commission: __, refunds, ...rest } = booking;
    return { ...rest, refunds: refunds.map(({ amount: ___, ...refund }) => refund) };
  }

  function suspension<Item extends Bus | CrewMember>(path: string, items: Item[]) {
    return http.post<{ id: string }, Suspension>(
      `${baseUrl}/admin/${path}/:id/suspend`,
      async ({ request, params }) => {
        const refused = guard(request, true);
        if (refused) return refused;
        const item = items.find(({ id }) => id === params.id);
        if (!item) return missing();
        const { suspended, reason } = await request.json();
        item.status = suspended ? "suspended" : "active";
        item.statusReason = suspended ? reason : null;
        return json(item);
      },
    );
  }

  /** A booking change that happens once for each idempotency key. */
  function change<Body extends { reason: string }>(
    action: string,
    apply: (booking: BookingDetails, body: Body, user: User) => Response | undefined,
  ) {
    return http.post<{ id: string }, Body>(
      `${baseUrl}/admin/bookings/:id/${action}`,
      async ({ request, params }) => {
        const refused = guard(request);
        const user = account(request);
        if (refused || !user) return refused;
        const key = request.headers.get("Idempotency-Key");
        if (!key) return problem(400, "idempotency_key_missing", "Send an Idempotency-Key.");
        if (replies.has(key)) return json(replies.get(key) as object);
        const booking = db.bookings.find(({ id }) => id === params.id);
        if (!booking) return missing();
        const body = await request.json();
        if (!body.reason) return problem(422, "reason_required", "Give a reason.");
        const failed = apply(booking, body, user);
        if (failed) return failed;
        const reply = structuredClone(showBooking(booking, user.role === "super_admin"));
        replies.set(key, reply);
        return json(reply);
      },
    );
  }
  const log = (booking: BookingDetails, event: string, user: User) =>
    booking.history.push({ at: new Date().toISOString(), event, by: user.name });

  return [
    list(
      "buses",
      () => db.buses,
      (bus, param) =>
        is(param("companyId"), bus.company.id) &&
        is(param("status"), bus.status) &&
        documentsAre(param("documents"), bus.documents, 2) &&
        has(param("search"), bus.registrationNumber, bus.company.name),
    ),
    suspension("buses", db.buses),

    list(
      "crew",
      () => db.crew,
      (member, param) =>
        is(param("companyId"), member.company.id) &&
        is(param("status"), member.status) &&
        is(param("role"), member.role) &&
        documentsAre(param("documents"), member.documents, member.role === "driver" ? 2 : 1) &&
        has(param("search"), member.name, member.phone),
    ),
    suspension("crew", db.crew),

    list(
      "trips",
      () => db.trips,
      (trip, param) =>
        is(param("companyId"), trip.company.id) &&
        is(param("status"), trip.status) &&
        within(trip.departsAt, param("from"), param("to")) &&
        (!param("needsAttention") || !trip.bus || !trip.driver || trip.openReports > 0),
    ),
    http.get<{ id: string }>(`${baseUrl}/admin/trips/:id`, ({ request, params }) => {
      const trip = db.trips.find(({ id }) => id === params.id);
      return guard(request) ?? (trip ? json(trip) : missing());
    }),

    list(
      "bookings",
      () => db.bookings,
      (booking, param) =>
        is(param("companyId"), booking.company.id) &&
        is(param("tripId"), booking.trip.id) &&
        is(param("status"), booking.status) &&
        within(booking.trip.departsAt, param("from"), param("to")) &&
        has(
          param("search"),
          booking.reference,
          booking.customer.phone,
          ...booking.passengers.flatMap((passenger) => [passenger.name, passenger.phone]),
        ),
      showBooking,
    ),
    http.get<{ id: string }>(`${baseUrl}/admin/bookings/:id`, ({ request, params }) => {
      const booking = db.bookings.find(({ id }) => id === params.id);
      return guard(request) ?? (booking ? json(showBooking(booking, isAdmin(request))) : missing());
    }),
    change<Cancellation>("cancel", (booking, body, user) => {
      if (booking.status !== "confirmed") {
        return problem(409, "status_changed", "This booking can't be cancelled any more.");
      }
      if (user.role !== "super_admin" && !["policy", "full"].includes(body.refund)) {
        return problem(403, "forbidden", "Only a super admin can choose this refund.");
      }
      const total = booking.total?.amount ?? 0;
      const amount = {
        policy: Math.round(total * 0.9),
        full: total,
        none: 0,
        custom: body.refundAmount?.amount ?? 0,
      }[body.refund];
      if (amount > total) {
        return problem(422, "refund_too_high", "The refund is more than the customer paid.");
      }
      booking.status = "cancelled";
      const status = db.settings.refundApproval === "platform" ? "requested" : "processing";
      booking.refundStatus = amount ? status : "none";
      if (amount) {
        booking.refunds.push({
          id: `rfd_${booking.id}`,
          amount: ghs(amount),
          status,
          createdAt: new Date().toISOString(),
        });
      }
      log(booking, "cancelled", user);
    }),
    change<Override>("override", (booking, body, user) => {
      if (body.action === "mark_completed") {
        if (booking.status !== "missed") {
          return problem(
            409,
            "status_changed",
            "Only a missed booking can be marked as completed.",
          );
        }
        booking.status = "completed";
      } else if (body.action === "move_trip") {
        const trip = db.trips.find(({ id }) => id === body.tripId);
        if (!trip || trip.company.id !== booking.company.id || trip.status !== "scheduled") {
          return problem(422, "trip_not_allowed", "Choose an upcoming trip of the same company.");
        }
        const free = trip.capacity - trip.sold - trip.held - trip.blocked;
        if (free < booking.passengers.length) {
          return problem(409, "trip_full", "That bus doesn't have enough free seats.");
        }
        booking.trip = { id: trip.id, route: trip.route, departsAt: trip.departsAt };
        booking.status = "confirmed";
        trip.sold += booking.passengers.length;
      } else {
        Object.assign(booking.passengers[0] ?? {}, body.passenger);
      }
      log(booking, body.action, user);
    }),

    list(
      "customers",
      () => db.customers,
      (customer, param) =>
        is(param("status"), customer.status) &&
        has(param("search"), customer.name, customer.phone, customer.email),
      (customer) => ({
        ...customer,
        bookings: db.bookings.filter((booking) => booking.customer.id === customer.id).length,
      }),
    ),
    http.get<{ id: string }>(`${baseUrl}/admin/customers/:id`, ({ request, params }) => {
      const refused = guard(request);
      if (refused) return refused;
      const customer = db.customers.find(({ id }) => id === params.id);
      if (!customer) return missing();
      const bookings = db.bookings.filter((booking) => booking.customer.id === customer.id);
      return json({
        ...customer,
        bookings: bookings.length,
        recentBookings: bookings
          .slice(0, 20)
          .map(({ id, reference, company, trip, status, history }) => ({
            id,
            reference,
            company: company.name,
            route: `${trip.route.origin} to ${trip.route.destination}`,
            createdAt: history[0]?.at ?? trip.departsAt,
            status,
          })),
      });
    }),
    http.put<
      { id: string },
      { status: CustomerDetails["status"]; reason?: string; until?: string }
    >(`${baseUrl}/admin/customers/:id/status`, async ({ request, params }) => {
      const refused = guard(request);
      if (refused) return refused;
      const customer = db.customers.find(({ id }) => id === params.id);
      if (!customer) return missing();
      const { status, reason, until } = await request.json();
      Object.assign(customer, { status, statusReason: reason ?? null, until: until ?? null });
      return json({ ...customer, bookings: 0 });
    }),

    list(
      "reviews",
      () => db.reviews,
      (review, param) =>
        is(param("companyId"), review.company.id) &&
        is(param("status"), review.status) &&
        is(param("stars"), String(review.trip)) &&
        has(param("search"), review.comment, review.customerName, review.driver?.name),
    ),
    http.patch<{ id: string }, { status: Review["status"] }>(
      `${baseUrl}/admin/reviews/:id`,
      async ({ request, params }) => {
        const refused = guard(request);
        if (refused) return refused;
        const review = db.reviews.find(({ id }) => id === params.id);
        if (!review) return missing();
        review.status = (await request.json()).status;
        return json(review);
      },
    ),
  ];
}
