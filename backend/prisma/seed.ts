// =============================================================================
// Seed idempotente de demostración — SOLO PARA ENTORNO LOCAL.
// Se puede ejecutar varias veces: crea lo que falta y no sobrescribe cambios
// hechos desde la app (usa claves estables: correos, slugs y códigos de plan).
// =============================================================================
import "dotenv/config";
import { deflateSync } from "node:zlib";
import { createPrismaClient, setPrismaClient } from "../src/services/prisma";
import { hashPassword } from "../src/modules/auth/password";
import { saveFile } from "../src/services/storage";
import { sha256Hex } from "../src/utils/crypto";
import { limaDateTime, toLimaParts } from "../../shared/format";
import type { EventFormat, EventStatus, PaymentStatus, PrismaClient, RegistrationStatus } from "../src/generated/prisma/client";

if (process.env.NODE_ENV === "production" && process.env.SEED_DEMO_DATA !== "true") {
  console.log("[seed] SEED_DEMO_DATA no está activo: no se cargan datos de demostración.");
  process.exit(0);
}

const prisma: PrismaClient = createPrismaClient(process.env.DATABASE_URL!);
setPrismaClient(prisma);

export const DEMO_PASSWORD = "AlToque123";
const DAY = 24 * 60 * 60 * 1000;

// --- utilidades ---------------------------------------------------------------

function at(daysFromToday: number, time: string) {
  const today = toLimaParts(new Date()).date;
  const base = limaDateTime(today, time);
  return new Date(base.getTime() + daysFromToday * DAY);
}

/** PNG sólido (sin texto) para comprobantes / QR de demostración. */
function demoPng(width: number, height: number, rgb: [number, number, number]) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) row.set(rgb, 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: height }, (_, y) => {
    // Franja superior más oscura para que parezca una captura.
    if (y < height * 0.12) {
      const dark = Buffer.alloc(1 + width * 3);
      for (let x = 0; x < width; x++) dark.set(rgb.map((v) => Math.floor(v * 0.6)), 1 + x * 3);
      return dark;
    }
    return row;
  }));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- planes -------------------------------------------------------------------

async function seedPlans() {
  const plans = [
    {
      code: "DEMO" as const,
      name: "Demostración",
      description: "Plan local para explorar Al Toque sin cobros. Eventos ilimitados.",
      priceCents: 0,
      priceWithIgvCents: 0,
      interval: "MONTHLY" as const,
      features: ["Eventos ilimitados en entorno local", "Todas las funciones del MVP", "Sin cobros"],
      maxPublishedEvents: null,
      isPublic: false,
    },
    {
      code: "EVENT_SINGLE" as const,
      name: "Evento individual",
      description: "Ideal para una pichanga o un torneo puntual.",
      priceCents: 1000,
      priceWithIgvCents: 1180,
      interval: "ONE_TIME" as const,
      features: [
        "1 evento publicado",
        "Inscripciones y control de cupos",
        "Validación de pagos Yape / Plin",
        "Equipos, partidos y resultados",
        "Reporte CSV y PDF",
      ],
      maxPublishedEvents: 1,
      isPublic: true,
    },
    {
      code: "PRO_MONTHLY" as const,
      name: "Plan Pro",
      description: "Para organizadores que juegan todas las semanas.",
      priceCents: 4000,
      priceWithIgvCents: 4720,
      interval: "MONTHLY" as const,
      features: [
        "Eventos ilimitados",
        "Pichangas recurrentes (duplicar evento)",
        "Lista de espera automática",
        "Torneos con tabla de posiciones",
        "Reportes y exportaciones",
      ],
      maxPublishedEvents: null,
      isPublic: true,
    },
  ];
  for (const plan of plans) {
    await prisma.plan.upsert({ where: { code: plan.code }, create: plan, update: plan });
  }
}

// --- usuarios -----------------------------------------------------------------

interface DemoUser {
  email: string;
  fullName: string;
  roles?: ("PLAYER" | "ORGANIZER" | "ADMIN")[];
  phone?: string;
  district?: string;
  position?: "GOALKEEPER" | "DEFENDER" | "MIDFIELDER" | "FORWARD";
  foot?: "LEFT" | "RIGHT" | "BOTH";
  level?: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
}

const PLAYERS: DemoUser[] = [
  { email: "jugador@altoque.local", fullName: "Diego Quispe Huamán", phone: "987111222", district: "Surquillo", position: "MIDFIELDER", foot: "RIGHT", level: "INTERMEDIATE" },
  { email: "luis.mendoza@altoque.local", fullName: "Luis Mendoza Rojas", district: "Miraflores", position: "FORWARD", foot: "RIGHT", level: "ADVANCED" },
  { email: "jorge.paredes@altoque.local", fullName: "Jorge Paredes Salazar", district: "San Isidro", position: "DEFENDER", foot: "LEFT", level: "INTERMEDIATE" },
  { email: "renzo.vargas@altoque.local", fullName: "Renzo Vargas Torres", district: "Barranco", position: "GOALKEEPER", foot: "RIGHT", level: "INTERMEDIATE" },
  { email: "kevin.flores@altoque.local", fullName: "Kevin Flores Chávez", district: "Surco", position: "FORWARD", foot: "BOTH", level: "ADVANCED" },
  { email: "andres.castillo@altoque.local", fullName: "Andrés Castillo Ríos", district: "San Borja", position: "MIDFIELDER", foot: "RIGHT", level: "BEGINNER" },
  { email: "piero.gutierrez@altoque.local", fullName: "Piero Gutiérrez León", district: "Lince", position: "DEFENDER", foot: "RIGHT", level: "INTERMEDIATE" },
  { email: "bruno.salas@altoque.local", fullName: "Bruno Salas Medina", district: "Jesús María", position: "MIDFIELDER", foot: "LEFT", level: "ADVANCED" },
  { email: "christian.ramos@altoque.local", fullName: "Christian Ramos Cárdenas", district: "Pueblo Libre", position: "FORWARD", foot: "RIGHT", level: "INTERMEDIATE" },
  { email: "gonzalo.huerta@altoque.local", fullName: "Gonzalo Huerta Silva", district: "Magdalena del Mar", position: "DEFENDER", foot: "RIGHT", level: "BEGINNER" },
  { email: "marco.espinoza@altoque.local", fullName: "Marco Espinoza Delgado", district: "Chorrillos", position: "GOALKEEPER", foot: "LEFT", level: "INTERMEDIATE" },
  { email: "sebastian.rojas@altoque.local", fullName: "Sebastián Rojas Pinto", district: "La Molina", position: "MIDFIELDER", foot: "RIGHT", level: "ADVANCED" },
  { email: "alonso.nunez@altoque.local", fullName: "Alonso Núñez Vega", district: "Miraflores", position: "FORWARD", foot: "RIGHT", level: "INTERMEDIATE" },
  { email: "fabricio.leon@altoque.local", fullName: "Fabricio León Arce", district: "San Miguel", position: "DEFENDER", foot: "BOTH", level: "INTERMEDIATE" },
  { email: "rodrigo.cruz@altoque.local", fullName: "Rodrigo Cruz Benites", district: "Surquillo", position: "MIDFIELDER", foot: "RIGHT", level: "BEGINNER" },
  { email: "matias.soto@altoque.local", fullName: "Matías Soto Carrillo", district: "Breña", position: "FORWARD", foot: "LEFT", level: "INTERMEDIATE" },
];

async function upsertUser(u: DemoUser, passwordHash: string) {
  const roles = u.roles ?? ["PLAYER"];
  const user = await prisma.user.upsert({
    where: { email: u.email },
    create: {
      email: u.email,
      fullName: u.fullName,
      passwordHash,
      roles,
      profile: {
        create: {
          phone: u.phone ?? null,
          district: u.district ?? null,
          position: u.position ?? null,
          dominantFoot: u.foot ?? null,
          skillLevel: u.level ?? null,
        },
      },
    },
    update: {},
  });
  return user;
}

async function upsertOrganizer(slug: string, name: string, ownerId: string, demoPlanId: string) {
  let organizer = await prisma.organizer.findUnique({ where: { slug } });
  if (!organizer) {
    organizer = await prisma.organizer.create({
      data: {
        slug,
        name,
        ownerId,
        members: { create: { userId: ownerId, role: "OWNER" } },
        subscriptions: { create: { planId: demoPlanId, status: "DEMO", currentPeriodStart: new Date() } },
      },
    });
  }
  return organizer;
}

// --- eventos --------------------------------------------------------------------

interface SeedParticipant {
  userId: string;
  status: RegistrationStatus;
  payment?: PaymentStatus;
  method?: "YAPE" | "PLIN";
  rejectionReason?: string;
}

interface SeedEvent {
  slug: string;
  name: string;
  description: string;
  format?: EventFormat;
  status: EventStatus;
  start: Date;
  hours: number;
  venue: string;
  address: string;
  district: string;
  priceCents: number;
  maxParticipants: number;
  teamCount: number;
  teamCapacity: number;
  participants: SeedParticipant[];
  teams?: { name: string; color: string; players: number[] }[];
  matches?: { home: number; away: number; minutesAfterStart: number; status: "SCHEDULED" | "FINISHED" | "IN_PROGRESS"; goals?: { team: "home" | "away"; scorer?: number; minute: number }[]; round?: number }[];
  waitlist?: string[];
}

async function seedEvent(organizerId: string, createdById: string, reviewerId: string, def: SeedEvent) {
  const existing = await prisma.event.findUnique({ where: { slug: def.slug } });
  if (existing) return existing;
  const endsAt = new Date(def.start.getTime() + def.hours * 60 * 60 * 1000);
  const isPast = def.status === "FINISHED";
  const event = await prisma.event.create({
    data: {
      organizerId,
      createdById,
      slug: def.slug,
      name: def.name,
      description: def.description,
      format: def.format ?? "PICHANGA",
      modality: "F7",
      startsAt: def.start,
      endsAt,
      venue: def.venue,
      address: def.address,
      district: def.district,
      priceCents: def.priceCents,
      maxParticipants: def.maxParticipants,
      teamCount: def.teamCount,
      teamCapacity: def.teamCapacity,
      reservationMinutes: 60,
      status: def.status,
      publishedAt: def.status === "DRAFT" ? null : new Date(def.start.getTime() - 6 * DAY),
      finishedAt: isPast ? endsAt : null,
    },
  });

  const participantIds: string[] = [];
  let i = 0;
  for (const p of def.participants) {
    const reservedAt = new Date(Math.min(def.start.getTime() - (5 - (i % 4)) * DAY, Date.now() - (i + 1) * 60_000));
    const participant = await prisma.eventParticipant.create({
      data: {
        organizerId,
        eventId: event.id,
        userId: p.userId,
        status: p.status,
        reservedAt,
        expiresAt: p.status === "RESERVED" ? new Date(Date.now() + 55 * 60_000) : null,
        confirmedAt: p.status === "CONFIRMED" ? new Date(reservedAt.getTime() + 3 * 60 * 60 * 1000) : null,
      },
    });
    participantIds.push(participant.id);
    if (p.payment && def.priceCents > 0) {
      const png = demoPng(240, 420, p.method === "PLIN" ? [0, 166, 200] : [116, 36, 148]);
      const key = await saveFile(`receipts/${organizerId}`, png, "png");
      const reviewed = p.payment !== "PENDING";
      await prisma.participantPayment.create({
        data: {
          organizerId,
          eventId: event.id,
          participantId: participant.id,
          amountCents: def.priceCents,
          methodType: p.method ?? "YAPE",
          operationNumber: String(10_000_000 + Math.floor(Math.random() * 89_999_999)),
          status: p.payment,
          submittedAt: new Date(reservedAt.getTime() + 20 * 60_000),
          reviewedAt: reviewed ? new Date(reservedAt.getTime() + 3 * 60 * 60 * 1000) : null,
          reviewedById: reviewed ? reviewerId : null,
          rejectionReason: p.rejectionReason ?? null,
          receipts: {
            create: {
              organizerId,
              uploadedById: p.userId,
              storageKey: key,
              mimeType: "image/png",
              sizeBytes: png.length,
              sha256: sha256Hex(png),
            },
          },
        },
      });
    }
    i++;
  }

  const teamIds: string[] = [];
  for (const t of def.teams ?? []) {
    const team = await prisma.team.create({
      data: { organizerId, eventId: event.id, name: t.name, color: t.color, capacity: def.teamCapacity },
    });
    teamIds.push(team.id);
    for (const idx of t.players) {
      if (participantIds[idx]) await prisma.teamPlayer.create({ data: { teamId: team.id, participantId: participantIds[idx]! } });
    }
  }

  for (const m of def.matches ?? []) {
    const homeTeamId = teamIds[m.home]!;
    const awayTeamId = teamIds[m.away]!;
    const goals = m.goals ?? [];
    await prisma.match.create({
      data: {
        organizerId,
        eventId: event.id,
        homeTeamId,
        awayTeamId,
        round: m.round ?? 1,
        scheduledAt: new Date(def.start.getTime() + m.minutesAfterStart * 60_000),
        status: m.status,
        homeScore: goals.filter((g) => g.team === "home").length,
        awayScore: goals.filter((g) => g.team === "away").length,
        finishedAt: m.status === "FINISHED" ? new Date(def.start.getTime() + (m.minutesAfterStart + 25) * 60_000) : null,
        goals: {
          create: goals.map((g) => ({
            teamId: g.team === "home" ? homeTeamId : awayTeamId,
            scorerParticipantId: g.scorer !== undefined ? participantIds[g.scorer] ?? null : null,
            minute: g.minute,
          })),
        },
      },
    });
  }

  for (const [idx, userId] of (def.waitlist ?? []).entries()) {
    await prisma.waitlistEntry.create({
      data: { organizerId, eventId: event.id, userId, createdAt: new Date(Date.now() - (10 - idx) * 60_000) },
    });
  }
  return event;
}

async function seedPaymentMethods(organizerId: string, methods: { type: "YAPE" | "PLIN"; holderName: string; phoneNumber: string }[]) {
  const count = await prisma.paymentMethod.count({ where: { organizerId } });
  if (count > 0) return;
  for (const m of methods) {
    const png = demoPng(260, 260, m.type === "YAPE" ? [116, 36, 148] : [0, 166, 200]);
    const key = await saveFile(`media/qr/${organizerId}`, png, "png");
    await prisma.paymentMethod.create({ data: { ...m, organizerId, qrImageKey: key } });
  }
}

// --- principal ------------------------------------------------------------------

async function main() {
  console.log("[seed] Cargando datos de demostración (idempotente)...");
  await seedPlans();
  const demoPlan = await prisma.plan.findUniqueOrThrow({ where: { code: "DEMO" } });
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  await upsertUser({ email: "admin@altoque.local", fullName: "Administración Al Toque", roles: ["PLAYER", "ADMIN"] }, passwordHash);
  const org1Owner = await upsertUser(
    { email: "organizador@altoque.local", fullName: "Carlos Ramírez Soto", roles: ["PLAYER", "ORGANIZER"], phone: "987654321", district: "Miraflores", position: "DEFENDER" },
    passwordHash,
  );
  const org2Owner = await upsertUser(
    { email: "organizador2@altoque.local", fullName: "María Fernanda Torres", roles: ["PLAYER", "ORGANIZER"], phone: "912345678", district: "Santiago de Surco" },
    passwordHash,
  );
  const players = [];
  for (const p of PLAYERS) players.push(await upsertUser(p, passwordHash));
  const P = players.map((p) => p.id);
  const demoPlayer = P[0]!;

  const org1 = await upsertOrganizer("pichangas-miraflores", "Pichangas Miraflores", org1Owner.id, demoPlan.id);
  const org2 = await upsertOrganizer("liga-surco-f7", "Liga Surco F7", org2Owner.id, demoPlan.id);

  await seedPaymentMethods(org1.id, [
    { type: "YAPE", holderName: "Carlos Ramírez Soto", phoneNumber: "987654321" },
    { type: "PLIN", holderName: "Carlos Ramírez Soto", phoneNumber: "987654321" },
  ]);
  await seedPaymentMethods(org2.id, [{ type: "YAPE", holderName: "María Fernanda Torres", phoneNumber: "912345678" }]);

  const C = (userId: string, payment: PaymentStatus = "APPROVED", method: "YAPE" | "PLIN" = "YAPE"): SeedParticipant => ({
    userId,
    status: payment === "APPROVED" ? "CONFIRMED" : payment === "PENDING" ? "PENDING_VALIDATION" : "RESERVED",
    payment,
    method,
  });

  // --- Organizador 1: Pichangas Miraflores ---------------------------------------
  await seedEvent(org1.id, org1Owner.id, org1Owner.id, {
    slug: "pichanga-jueves-miraflores",
    name: "Pichanga de los jueves — Miraflores",
    description:
      "Pichanga semanal de fútbol 7 en cancha sintética. Nivel intermedio, buen ambiente y juego limpio. Trae polo claro y oscuro. Pago por Yape o Plin hasta una hora después de inscribirte.",
    status: "PUBLISHED",
    start: at(3, "20:00"),
    hours: 2,
    venue: "Complejo Deportivo El Ejército",
    address: "Av. del Ejército 1250, Miraflores",
    district: "Miraflores",
    priceCents: 1500,
    maxParticipants: 14,
    teamCount: 2,
    teamCapacity: 7,
    participants: [
      C(P[1]!), C(P[2]!), C(P[3]!, "APPROVED", "PLIN"), C(P[4]!), C(P[5]!), C(P[6]!, "APPROVED", "PLIN"),
      C(P[7]!, "PENDING"), C(P[8]!, "PENDING", "PLIN"),
      { ...C(P[9]!, "REJECTED"), rejectionReason: "El monto de la captura no coincide (S/ 10). Envía el comprobante por S/ 15." },
      { userId: demoPlayer, status: "RESERVED" },
    ],
    teams: [
      { name: "Verde", color: "#166534", players: [0, 2, 4] },
      { name: "Blanco", color: "#334155", players: [1, 3, 5] },
    ],
  });

  await seedEvent(org1.id, org1Owner.id, org1Owner.id, {
    slug: "pichanga-sabatina-surquillo",
    name: "Pichanga sabatina — Surquillo",
    description: "Fulbito de sábado por la mañana. Cupos completos: únete a la lista de espera y te avisamos si se libera un cupo.",
    status: "PUBLISHED",
    start: at(5, "09:00"),
    hours: 2,
    venue: "Losa Deportiva Surquillo",
    address: "Jr. Dante 650, Surquillo",
    district: "Surquillo",
    priceCents: 1200,
    maxParticipants: 10,
    teamCount: 2,
    teamCapacity: 5,
    participants: [P[1]!, P[2]!, P[3]!, P[4]!, P[5]!, P[6]!, P[7]!, P[8]!, P[10]!, P[11]!].map((u, idx) => C(u, "APPROVED", idx % 2 ? "PLIN" : "YAPE")),
    waitlist: [demoPlayer, P[12]!],
  });

  for (const [weeksAgo, suffix] of [[2, "a"], [6, "b"], [10, "c"]] as const) {
    await seedEvent(org1.id, org1Owner.id, org1Owner.id, {
      slug: `pichanga-martes-miraflores-${suffix}`,
      name: "Pichanga del martes — Miraflores",
      description: "Edición finalizada de la pichanga de los martes.",
      status: "FINISHED",
      start: at(-7 * weeksAgo, "20:00"),
      hours: 2,
      venue: "Complejo Deportivo El Ejército",
      address: "Av. del Ejército 1250, Miraflores",
      district: "Miraflores",
      priceCents: 1500,
      maxParticipants: 14,
      teamCount: 2,
      teamCapacity: 7,
      participants: P.slice(0, 12 - (weeksAgo % 3)).map((u) => C(u)),
      teams: [
        { name: "Verde", color: "#166534", players: [0, 1, 2, 3, 4, 5] },
        { name: "Blanco", color: "#334155", players: [6, 7, 8, 9] },
      ],
      matches: [
        {
          home: 0,
          away: 1,
          minutesAfterStart: 0,
          status: "FINISHED",
          goals: [
            { team: "home", scorer: 1, minute: 8 },
            { team: "away", scorer: 7, minute: 15 },
            { team: "home", scorer: 4, minute: 31 },
          ],
        },
        { home: 1, away: 0, minutesAfterStart: 60, status: "FINISHED", goals: [{ team: "home", scorer: 8, minute: 12 }] },
      ],
    });
  }

  await seedEvent(org1.id, org1Owner.id, org1Owner.id, {
    slug: "pichanga-nocturna-barranco",
    name: "Pichanga nocturna — Barranco",
    description: "Borrador: confirmar disponibilidad de la cancha antes de publicar.",
    status: "DRAFT",
    start: at(9, "21:00"),
    hours: 2,
    venue: "Cancha Sintética Barranco",
    address: "Av. Pedro de Osma 220, Barranco",
    district: "Barranco",
    priceCents: 1800,
    maxParticipants: 14,
    teamCount: 2,
    teamCapacity: 7,
    participants: [],
  });

  // --- Organizador 2: Liga Surco F7 ----------------------------------------------
  const TEAMS4 = [
    { name: "Los Halcones", color: "#1d4ed8" },
    { name: "Real Surco", color: "#b91c1c" },
    { name: "Deportivo Higuereta", color: "#ca8a04" },
    { name: "Atlético Monterrico", color: "#0f766e" },
  ];
  await seedEvent(org2.id, org2Owner.id, org2Owner.id, {
    slug: "copa-navidad-f7-san-borja",
    name: "Copa Navidad F7 — San Borja",
    description: "Torneo relámpago de fútbol 7 con cuatro equipos, todos contra todos.",
    format: "TOURNAMENT",
    status: "FINISHED",
    start: at(-8, "15:00"),
    hours: 4,
    venue: "Polideportivo Limatambo",
    address: "Av. Aviación 2950, San Borja",
    district: "San Borja",
    priceCents: 2000,
    maxParticipants: 16,
    teamCount: 4,
    teamCapacity: 4,
    participants: [demoPlayer, ...P.slice(1, 16)].map((u, idx) => C(u, "APPROVED", idx % 3 ? "YAPE" : "PLIN")),
    teams: TEAMS4.map((t, idx) => ({ ...t, players: [idx * 4, idx * 4 + 1, idx * 4 + 2, idx * 4 + 3] })),
    matches: [
      { home: 0, away: 1, round: 1, minutesAfterStart: 0, status: "FINISHED", goals: [{ team: "home", scorer: 0, minute: 5 }, { team: "home", scorer: 1, minute: 18 }, { team: "away", scorer: 4, minute: 20 }] },
      { home: 2, away: 3, round: 1, minutesAfterStart: 30, status: "FINISHED", goals: [{ team: "away", scorer: 12, minute: 11 }] },
      { home: 0, away: 2, round: 2, minutesAfterStart: 60, status: "FINISHED", goals: [{ team: "home", scorer: 0, minute: 9 }, { team: "away", scorer: 8, minute: 22 }] },
      { home: 1, away: 3, round: 2, minutesAfterStart: 90, status: "FINISHED", goals: [{ team: "home", scorer: 5, minute: 3 }, { team: "home", scorer: 6, minute: 14 }] },
      { home: 0, away: 3, round: 3, minutesAfterStart: 120, status: "FINISHED", goals: [{ team: "home", scorer: 2, minute: 7 }, { team: "away", scorer: 13, minute: 19 }, { team: "home", scorer: 0, minute: 24 }] },
      { home: 1, away: 2, round: 3, minutesAfterStart: 150, status: "FINISHED", goals: [{ team: "away", scorer: 9, minute: 16 }] },
    ],
  });

  await seedEvent(org2.id, org2Owner.id, org2Owner.id, {
    slug: "torneo-relampago-f7-surco",
    name: "Torneo Relámpago F7 — Surco",
    description: "Cuatro equipos, partidos de 25 minutos y tabla de posiciones en vivo. Inscripción individual: el organizador arma los equipos.",
    format: "TOURNAMENT",
    status: "PUBLISHED",
    start: at(10, "16:00"),
    hours: 4,
    venue: "Complejo Deportivo Higuereta",
    address: "Av. Tomás Marsano 3550, Santiago de Surco",
    district: "Santiago de Surco",
    priceCents: 2500,
    maxParticipants: 28,
    teamCount: 4,
    teamCapacity: 7,
    participants: [
      { ...C(demoPlayer, "PENDING") },
      ...P.slice(1, 11).map((u, idx) => C(u, idx < 8 ? "APPROVED" : "PENDING")),
    ],
    teams: TEAMS4.map((t, idx) => ({ ...t, players: [idx * 2 + 1, idx * 2 + 2] })),
    matches: [
      { home: 0, away: 1, round: 1, minutesAfterStart: 0, status: "SCHEDULED" },
      { home: 2, away: 3, round: 1, minutesAfterStart: 30, status: "SCHEDULED" },
      { home: 0, away: 2, round: 2, minutesAfterStart: 60, status: "SCHEDULED" },
      { home: 1, away: 3, round: 2, minutesAfterStart: 90, status: "SCHEDULED" },
      { home: 0, away: 3, round: 3, minutesAfterStart: 120, status: "SCHEDULED" },
      { home: 1, away: 2, round: 3, minutesAfterStart: 150, status: "SCHEDULED" },
    ],
  });

  await seedEvent(org2.id, org2Owner.id, org2Owner.id, {
    slug: "fulbito-gratis-domingo-san-miguel",
    name: "Fulbito gratuito de domingo — San Miguel",
    description: "Partido amistoso gratuito para nuevos jugadores de la liga. Inscripción inmediata, sin pago.",
    status: "PUBLISHED",
    start: at(6, "10:00"),
    hours: 2,
    venue: "Parque Media Luna",
    address: "Av. La Marina 2200, San Miguel",
    district: "San Miguel",
    priceCents: 0,
    maxParticipants: 14,
    teamCount: 2,
    teamCapacity: 7,
    participants: P.slice(12, 16).map((u) => ({ userId: u, status: "CONFIRMED" as const })),
  });

  const counts = {
    users: await prisma.user.count(),
    events: await prisma.event.count(),
    participants: await prisma.eventParticipant.count(),
    payments: await prisma.participantPayment.count(),
    matches: await prisma.match.count(),
  };
  console.log("[seed] Listo:", JSON.stringify(counts));
}

main()
  .catch((error) => {
    console.error("[seed] Error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
