// Reportes del evento (participantes, pagos, ingresos, equipos, resultados) y
// exportaciones CSV / PDF disponibles durante EXPORT_RETENTION_DAYS (7 días).
import { env } from "../../config/env";
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { readStoredFile, saveFile } from "../../services/storage";
import { invalidState, notFound } from "../../utils/errors";
import { toCsv } from "../../utils/csv";
import { PdfDocument } from "../../utils/pdf";
import { slugify } from "../../utils/slug";
import { assertUuid, parseInput } from "../../validators/parse";
import { exportSchema } from "@shared/validators";
import { formatDate, formatDateTime, formatMoney, formatTimeRange } from "@shared/format";
import {
  eventStatusLabel,
  matchStatusLabel,
  paymentStatusLabel,
  registrationStatusLabel,
  type EventStatusValue,
  type MatchStatusValue,
  type PaymentStatusValue,
  type RegistrationStatusValue,
} from "@shared/labels";
import type { OrganizerContext } from "../organizers/organizer.service";
import { getOwnedEvent } from "../events/event.service";
import { computeStandings } from "../matches/standings";

export async function buildEventReport(ctx: OrganizerContext, eventId: string) {
  const event = await getOwnedEvent(ctx, eventId);
  const [participants, teams, matches, organizer] = await Promise.all([
    prisma.eventParticipant.findMany({
      where: { eventId: event.id, organizerId: ctx.organizerId },
      orderBy: { reservedAt: "asc" },
      include: {
        user: { select: { fullName: true, profile: { select: { phone: true } } } },
        payments: { orderBy: { submittedAt: "desc" }, select: { status: true, amountCents: true, methodType: true, reviewedAt: true } },
        teamPlayer: { select: { team: { select: { name: true } } } },
      },
    }),
    prisma.team.findMany({
      where: { eventId: event.id },
      orderBy: { name: "asc" },
      include: { players: { include: { participant: { select: { user: { select: { fullName: true } } } } } } },
    }),
    prisma.match.findMany({
      where: { eventId: event.id },
      orderBy: [{ round: "asc" }, { scheduledAt: "asc" }],
      include: { homeTeam: { select: { id: true, name: true } }, awayTeam: { select: { id: true, name: true } } },
    }),
    prisma.organizer.findUniqueOrThrow({ where: { id: ctx.organizerId }, select: { name: true } }),
  ]);

  const allPayments = participants.flatMap((p) => p.payments);
  const paymentTotals = (["PENDING", "APPROVED", "REJECTED", "REFUNDED"] as const).map((status) => {
    const list = allPayments.filter((p) => p.status === status);
    return { status, count: list.length, amountCents: list.reduce((s, p) => s + p.amountCents, 0) };
  });
  const registrationTotals = (["CONFIRMED", "PENDING_VALIDATION", "RESERVED", "CANCELED", "EXPIRED"] as const).map((status) => ({
    status,
    count: participants.filter((p) => p.status === status).length,
  }));

  return {
    event,
    organizerName: organizer.name,
    participants: participants.map((p) => ({
      name: p.user.fullName,
      phone: p.user.profile?.phone ?? "",
      status: p.status as RegistrationStatusValue,
      paymentStatus: (p.payments[0]?.status ?? null) as PaymentStatusValue | null,
      amountCents: p.payments[0]?.amountCents ?? null,
      team: p.teamPlayer?.team.name ?? "",
      reservedAt: p.reservedAt,
    })),
    registrationTotals,
    paymentTotals,
    revenueCents: paymentTotals.find((t) => t.status === "APPROVED")!.amountCents,
    teams: teams.map((t) => ({ name: t.name, color: t.color, players: t.players.map((pl) => pl.participant.user.fullName) })),
    matches: matches.map((m) => ({
      round: m.round,
      scheduledAt: m.scheduledAt,
      home: m.homeTeam.name,
      away: m.awayTeam.name,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      status: m.status as MatchStatusValue,
    })),
    standings:
      teams.length >= 2
        ? computeStandings(
            teams.map((t) => ({ id: t.id, name: t.name, color: t.color })),
            matches.map((m) => ({ homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId, homeScore: m.homeScore, awayScore: m.awayScore, status: m.status })),
          )
        : [],
  };
}

export type EventReport = Awaited<ReturnType<typeof buildEventReport>>;

function renderCsv(report: EventReport): Buffer {
  const e = report.event;
  return Buffer.from(
    toCsv([
      {
        title: `Reporte — ${e.name}`,
        headers: ["Campo", "Valor"],
        rows: [
          ["Organizador", report.organizerName],
          ["Fecha", formatDate(e.startsAt)],
          ["Horario", formatTimeRange(e.startsAt, e.endsAt)],
          ["Sede", `${e.venue} — ${e.address}`],
          ["Estado", eventStatusLabel[e.status as EventStatusValue]],
          ["Precio por jugador", formatMoney(e.priceCents)],
          ["Cupos", e.maxParticipants],
          ["Ingresos registrados (pagos aprobados)", formatMoney(report.revenueCents)],
        ],
      },
      {
        title: "Participantes",
        headers: ["Nombre", "Celular", "Inscripción", "Pago", "Monto", "Equipo", "Fecha de inscripción"],
        rows: report.participants.map((p) => [
          p.name,
          p.phone,
          registrationStatusLabel[p.status],
          p.paymentStatus ? paymentStatusLabel[p.paymentStatus] : "Sin pago",
          p.amountCents === null ? "" : (p.amountCents / 100).toFixed(2),
          p.team,
          formatDateTime(p.reservedAt),
        ]),
      },
      {
        title: "Estados de pago",
        headers: ["Estado", "Cantidad", "Monto (S/)"],
        rows: report.paymentTotals.map((t) => [paymentStatusLabel[t.status], t.count, (t.amountCents / 100).toFixed(2)]),
      },
      {
        title: "Equipos",
        headers: ["Equipo", "Jugadores"],
        rows: report.teams.map((t) => [t.name, t.players.join(" / ")]),
      },
      {
        title: "Resultados",
        headers: ["Fecha", "Local", "Marcador", "Visitante", "Estado"],
        rows: report.matches.map((m) => [
          formatDateTime(m.scheduledAt),
          m.home,
          `${m.homeScore} - ${m.awayScore}`,
          m.away,
          matchStatusLabel[m.status],
        ]),
      },
    ]),
    "utf8",
  );
}

function renderPdf(report: EventReport): Buffer {
  const e = report.event;
  const pdf = new PdfDocument(`Al Toque — ${e.name} — generado ${formatDateTime(new Date())}`);
  pdf.heading("Al Toque · Reporte del evento", 11);
  pdf.heading(e.name, 18);
  pdf.keyValues([
    ["Organizador", report.organizerName],
    ["Fecha y horario", `${formatDate(e.startsAt)} · ${formatTimeRange(e.startsAt, e.endsAt)}`],
    ["Sede", `${e.venue} — ${e.address}`],
    ["Estado", eventStatusLabel[e.status as EventStatusValue]],
    ["Precio por jugador", formatMoney(e.priceCents)],
    ["Cupos", String(e.maxParticipants)],
    ["Ingresos registrados", formatMoney(report.revenueCents)],
  ]);
  pdf.paragraph(
    "Los ingresos corresponden a pagos aprobados manualmente por el organizador. Los pagos por Yape/Plin llegan directamente al organizador; Al Toque no recibe ni custodia ese dinero.",
    8,
  );
  pdf.rule();
  pdf.heading("Resumen de participantes", 12);
  pdf.table(
    [
      { header: "Estado de inscripción", width: 3 },
      { header: "Cantidad", width: 1, align: "right" },
    ],
    report.registrationTotals.map((t) => [registrationStatusLabel[t.status], String(t.count)]),
  );
  pdf.heading("Estados de pago", 12);
  pdf.table(
    [
      { header: "Estado", width: 2 },
      { header: "Cantidad", width: 1, align: "right" },
      { header: "Monto", width: 1.4, align: "right" },
    ],
    report.paymentTotals.map((t) => [paymentStatusLabel[t.status], String(t.count), formatMoney(t.amountCents)]),
  );
  pdf.heading("Participantes", 12);
  pdf.table(
    [
      { header: "Nombre", width: 3 },
      { header: "Inscripción", width: 2 },
      { header: "Pago", width: 1.5 },
      { header: "Equipo", width: 1.8 },
    ],
    report.participants.map((p) => [
      p.name,
      registrationStatusLabel[p.status],
      p.paymentStatus ? paymentStatusLabel[p.paymentStatus] : "Sin pago",
      p.team || "—",
    ]),
  );
  if (report.teams.length > 0) {
    pdf.heading("Equipos", 12);
    pdf.table(
      [
        { header: "Equipo", width: 1.5 },
        { header: "Jugadores", width: 5 },
      ],
      report.teams.map((t) => [t.name, t.players.join(", ") || "Sin jugadores"]),
    );
  }
  if (report.matches.length > 0) {
    pdf.heading("Resultados", 12);
    pdf.table(
      [
        { header: "Fecha", width: 1.4 },
        { header: "Local", width: 2 },
        { header: "Marcador", width: 1, align: "right" },
        { header: "Visitante", width: 2 },
        { header: "Estado", width: 1.3 },
      ],
      report.matches.map((m) => [formatDateTime(m.scheduledAt), m.home, `${m.homeScore} - ${m.awayScore}`, m.away, matchStatusLabel[m.status]]),
    );
  }
  if (report.standings.some((s) => s.played > 0)) {
    pdf.heading("Tabla de posiciones", 12);
    pdf.table(
      [
        { header: "Equipo", width: 3 },
        { header: "PJ", width: 0.7, align: "right" },
        { header: "G", width: 0.7, align: "right" },
        { header: "E", width: 0.7, align: "right" },
        { header: "P", width: 0.7, align: "right" },
        { header: "DG", width: 0.8, align: "right" },
        { header: "Pts", width: 0.8, align: "right" },
      ],
      report.standings.map((s) => [s.name, String(s.played), String(s.won), String(s.drawn), String(s.lost), String(s.goalDifference), String(s.points)]),
    );
  }
  return pdf.toBuffer();
}

export async function createEventExport(ctx: OrganizerContext, eventId: string, input: unknown) {
  const { format } = parseInput(exportSchema, input);
  const report = await buildEventReport(ctx, eventId);
  if (report.event.status === "DRAFT") throw invalidState("Publica el evento antes de exportar su reporte.");
  const buffer = format === "CSV" ? renderCsv(report) : renderPdf(report);
  const ext = format === "CSV" ? "csv" : "pdf";
  const storageKey = await saveFile(`exports/${ctx.organizerId}`, buffer, ext);
  const now = new Date();
  const fileName = `al-toque-${slugify(report.event.name).slice(0, 60)}-${now.toISOString().slice(0, 10)}.${ext}`;
  return prisma.$transaction(async (tx) => {
    const exp = await tx.eventExport.create({
      data: {
        organizerId: ctx.organizerId,
        eventId: report.event.id,
        createdById: ctx.userId,
        format,
        storageKey,
        fileName,
        sizeBytes: buffer.length,
        expiresAt: new Date(now.getTime() + env().EXPORT_RETENTION_DAYS * 24 * 60 * 60 * 1000),
      },
    });
    await audit(tx, { organizerId: ctx.organizerId, actorId: ctx.userId, action: "report.exported", entityType: "EventExport", entityId: exp.id, metadata: { format } });
    return exp;
  });
}

export function listEventExports(ctx: OrganizerContext, eventId: string) {
  assertUuid(eventId, "El evento");
  return prisma.eventExport.findMany({
    where: { organizerId: ctx.organizerId, eventId, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    include: { createdBy: { select: { fullName: true } } },
  });
}

export async function getExportFile(ctx: OrganizerContext, exportId: string) {
  assertUuid(exportId, "El reporte");
  const exp = await prisma.eventExport.findFirst({ where: { id: exportId, organizerId: ctx.organizerId } });
  if (!exp || exp.expiresAt <= new Date()) throw notFound("El reporte (los reportes se conservan 7 días)");
  return { exp, buffer: await readStoredFile(exp.storageKey) };
}
