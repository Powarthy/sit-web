"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  Users,
} from "lucide-react";
import Link from "next/link";
import { localizedRoutes, type Locale } from "../data/site-content";
import { allergyConsent, bookingTermsLinkLabel, brunchTermsVersion, cancellationRule, legalContent } from "../data/legal-content";
import verificationCopy from "../data/brunch-verification-copy";
import PublishedBrunchMenus, { type LocalizedBrunchMenu } from "./PublishedBrunchMenus";
import { trackEvent } from "../lib/analytics";
import {
  formatPublishedOfferLabel,
  type BrunchOfferSummary,
} from "../lib/brunch-widget";

type BrunchDate = {
  date: string;
  endDate: string;
  slots: string[];
  title: string;
  titleI18n?: Partial<Record<Locale, string>>;
  shortText?: string;
  shortTextI18n?: Partial<Record<Locale, string>>;
  slotAvailability: Array<{
    time: string;
    available: boolean;
    remainingCapacity: number;
  }>;
};

type BrunchOffer = BrunchOfferSummary;

type FormState = {
  date: string;
  time: string;
  fullName: string;
  email: string;
  phone: string;
  allergies: string;
  allergyConsent: boolean;
  partySize: string;
  offerId: string;
};

const defaultForm: FormState = {
  date: "",
  time: "",
  fullName: "",
  email: "",
  phone: "",
  allergies: "",
  allergyConsent: false,
  partySize: "2",
  offerId: "",
};

const labelsByLocale: Record<
  Locale,
  {
    loading: string;
    noDates: string;
    noSlots: string;
    retry: string;
    date: string;
    time: string;
    fullName: string;
    email: string;
    phone: string;
    allergies: string;
    partySize: string;
    submit: string;
    sending: string;
    success: string;
    redirected: (time: string) => string;
    waiting: string;
    error: string;
    optional: string;
    people: string;
    slotsTitle: string;
    detailsTitle: string;
    confirmTitle: string;
    confirmBody: string;
    confirmBack: string;
    confirmOk: string;
    paymentNote: string;
    bookingTotal: string;
    offer: string;
    slotFullTitle: string;
    slotFullBody: string;
    chooseAlternate: (time: string) => string;
    chooseWaitlist: string;
    noAlternate: string;
    soldOut: string;
    serviceUnavailable: string;
  }
> = {
  fr: {
    loading: "Chargement des dates de brunch...",
    noDates:
      "Aucune date de brunch n'est ouverte à la réservation pour le moment.",
    noSlots: "Aucun créneau ouvert pour cette date.",
    retry: "Réessayer",
    date: "Date du brunch",
    time: "Créneau - deux services",
    fullName: "Nom et prénom",
    email: "Adresse mail",
    phone: "Téléphone",
    allergies: "Allergies",
    partySize: "Nombre de personnes",
    submit: "Confirmer la réservation",
    sending: "Envoi...",
    success: "Merci, votre demande de réservation est enregistrée.",
    redirected: (time) =>
      `Le créneau demandé est complet. Votre réservation a été enregistrée sur le service de ${time}.`,
    waiting:
      "Les deux services sont complets pour cette taille de table. Votre demande est enregistrée en liste d'attente.",
    error: "Impossible d'enregistrer la réservation. Merci de réessayer.",
    optional: "optionnel",
    people: "personnes",
    slotsTitle: "Deux services",
    detailsTitle: "Vos informations",
    confirmTitle: "Avant de confirmer",
    confirmBody:
      "Tous nos produits sont faits maison et préparés spécialement pour le brunch.",
    confirmBack: "Modifier",
    confirmOk: "Confirmer avec obligation de paiement",
    paymentNote: "Aucun montant n’est débité lors de la confirmation.",
    bookingTotal: "Total de la réservation",
    offer: "Offre brunch",
    slotFullTitle: "Ce service est complet",
    slotFullBody:
      "Le créneau choisi n'a plus de disponibilité pour cette taille de table. Vous pouvez choisir un autre service disponible ou rester sur liste d'attente pour ce créneau.",
    chooseAlternate: (time) => `Choisir le service de ${time}`,
    chooseWaitlist: "Me placer sur liste d'attente",
    noAlternate: "Aucun autre service disponible pour cette taille de table.",
    soldOut: "Complet",
    serviceUnavailable:
      "Le service de réservation est temporairement indisponible. Merci de réessayer.",
  },
  en: {
    loading: "Loading brunch dates...",
    noDates: "No brunch date is open for booking yet.",
    noSlots: "No slots are open for this date.",
    retry: "Try again",
    date: "Brunch date",
    time: "Time slot - two services",
    fullName: "Full name",
    email: "Email address",
    phone: "Phone",
    allergies: "Allergies",
    partySize: "Number of guests",
    submit: "Confirm booking",
    sending: "Sending...",
    success: "Thank you, your booking request has been saved.",
    redirected: (time) =>
      `The requested service is full. Your booking has been saved for the ${time} service.`,
    waiting:
      "Both services are full for this table size. Your request has been saved on the waiting list.",
    error: "We could not save the booking. Please try again.",
    optional: "optional",
    people: "guests",
    slotsTitle: "Two services",
    detailsTitle: "Your details",
    confirmTitle: "Before confirming",
    confirmBody:
      "All our products are homemade and prepared specially for brunch.",
    confirmBack: "Edit",
    confirmOk: "Confirm with obligation to pay",
    paymentNote: "No payment is taken when you confirm.",
    bookingTotal: "Booking total",
    offer: "Brunch offer",
    slotFullTitle: "This service is full",
    slotFullBody:
      "The selected time no longer has availability for this table size. You can choose another available service or stay on the waiting list for this time.",
    chooseAlternate: (time) => `Choose the ${time} service`,
    chooseWaitlist: "Join the waiting list",
    noAlternate: "No other service is available for this table size.",
    soldOut: "Sold out",
    serviceUnavailable:
      "The booking service is temporarily unavailable. Please try again.",
  },
  fi: {
    loading: "Ladataan brunssipäiviä...",
    noDates: "Brunssivarauksia ei ole vielä avoinna.",
    noSlots: "Tälle päivälle ei ole avoimia varausaikoja.",
    retry: "Yritä uudelleen",
    date: "Ajankohta",
    time: "Aika - kaksi kattausta",
    fullName: "Nimi",
    email: "Sähköposti",
    phone: "Puhelin",
    allergies: "Allergiat",
    partySize: "Henkilömäärä",
    submit: "Vahvista varaus",
    sending: "Lähetetään...",
    success: "Kiitos, varauspyyntösi on tallennettu.",
    redirected: (time) =>
      `Valitsemasi kattaus on täynnä. Varaus on tallennettu kattaukseen ${time}.`,
    waiting:
      "Molemmat kattaukset ovat täynnä tälle henkilömäärälle. Varauspyyntö on tallennettu jonotuslistalle.",
    error: "Varausta ei voitu tallentaa. Yritä uudelleen.",
    optional: "valinnainen",
    people: "henkilöä",
    slotsTitle: "Kaksi kattausta",
    detailsTitle: "Tietosi",
    confirmTitle: "Ennen vahvistusta",
    confirmBody:
      "Kaikki tuotteemme ovat kotitekoisia ja valmistetaan brunssia varten.",
    confirmBack: "Muokkaa",
    confirmOk: "Vahvista varaus, johon liittyy maksuvelvollisuus",
    paymentNote: "Vahvistuksen yhteydessä ei veloiteta maksua.",
    bookingTotal: "Varauksen kokonaishinta",
    offer: "Brunssitarjous",
    slotFullTitle: "Tämä kattaus on täynnä",
    slotFullBody:
      "Valitussa kattauksessa ei ole enää tilaa tälle henkilömäärälle. Voit valita toisen vapaan kattauksen tai jäädä jonotuslistalle tähän aikaan.",
    chooseAlternate: (time) => `Valitse kattaus ${time}`,
    chooseWaitlist: "Liity jonotuslistalle",
    noAlternate: "Toista vapaata kattausta ei ole tälle henkilömäärälle.",
    soldOut: "Täynnä",
    serviceUnavailable:
      "Varauspalvelu ei ole tilapäisesti käytettävissä. Yritä uudelleen.",
  },
};

function formatDate(dateId: string, locale: Locale) {
  const parsed = new Date(`${dateId}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateId;
  return parsed.toLocaleDateString(
    locale === "fr" ? "fr-FR" : locale === "en" ? "en-GB" : "fi-FI",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
    },
  );
}

function defaultSlot(date: BrunchDate | undefined) {
  return date?.slotAvailability.find(({ available }) => available)?.time ?? date?.slots[0] ?? "";
}

function getReservationService(time: string) {
  return time === "13:00" ? "service_2" : "service_1";
}

export default function BrunchReservationForm({
  locale,
  menus,
}: {
  locale: Locale;
  menus: LocalizedBrunchMenu[];
}) {
  const labels = labelsByLocale[locale] ?? labelsByLocale.fr;
  const verificationLabels = verificationCopy[locale];
  const [dates, setDates] = useState<BrunchDate[]>([]);
  const [offer, setOffer] = useState<BrunchOffer | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState<FormState>(() => ({ ...defaultForm, date: menus[0]?.date ?? "" }));
  const [loading, setLoading] = useState(true);
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [challenge, setChallenge] = useState<{ id: string; email: string; previewCode?: string } | null>(null);
  const [emailCode, setEmailCode] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [codeSending, setCodeSending] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const currentChallenge = challenge?.email === form.email.trim() ? challenge : null;
  const [datesError, setDatesError] = useState(false);
  const [message, setMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [slotConflict, setSlotConflict] = useState<{
    requestedTime: string;
    alternateTime: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadDates() {
      try {
        const response = await fetch("/api/brunch/dates", {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = (await response.json()) as {
          offer?: BrunchOffer;
          items?: BrunchDate[];
        };
        if (!response.ok || !payload.offer)
          throw new Error("dates_unavailable");
        const loadedOffer = payload.offer;
        const items = Array.isArray(payload.items) ? payload.items : [];
        if (controller.signal.aborted) return;
        setDates(items);
        setOffer(loadedOffer);
        setDatesError(false);
        setForm((prev) => {
          const date = prev.date || items[0]?.date || "";
          const availableDate = items.find((item) => item.date === date);
          return {
            ...prev,
            date,
            offerId: loadedOffer.id,
            time: defaultSlot(availableDate),
          };
        });
      } catch {
        if (!controller.signal.aborted) setDatesError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadDates();
    return () => controller.abort();
  }, [availabilityAttempt]);

  const dateOptions = [...new Set([...menus.map(({ date }) => date), ...dates.map(({ date }) => date)])].sort();
  const selectedDate = dates.find(({ date }) => date === form.date);
  const slots = selectedDate?.slots ?? [];
  const bookingReady = !loading && !datesError && Boolean(offer?.id) && slots.includes(form.time);

  async function requestEmailCode() {
    if (!bookingReady || codeSending || !formRef.current) return;
    const email = form.email.trim();
    setCodeSending(true);
    setVerificationError("");
    try {
      const response = await fetch("/api/brunch/email-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, locale, companyWebsite: new FormData(formRef.current).get("companyWebsite") }),
      });
      if (response.status === 429) {
        setVerificationError(verificationLabels.wait);
        return;
      }
      if (!response.ok) throw new Error("code_delivery_failed");
      const result = await response.json() as { id: string; previewCode?: string };
      setChallenge({ ...result, email });
      setEmailCode("");
    } catch {
      setVerificationError(verificationLabels.sendError);
    } finally {
      setCodeSending(false);
    }
  }

  async function sendReservation(choice?: "alternate" | "waitlist") {
    if (!bookingReady || sending || !formRef.current?.reportValidity() || !currentChallenge || !acceptedTerms) return;
    setSending(true);
    setMessage(null);
    setVerificationError("");
    let keepConfirmationOpen = false;
    try {
      const response = await fetch("/api/brunch/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          verificationId: currentChallenge.id,
          emailCode,
          acceptedTerms: brunchTermsVersion,
          companyWebsite: new FormData(formRef.current).get("companyWebsite"),
          locale,
          availabilityChoice: choice,
          alternateTime:
            choice === "alternate" ? slotConflict?.alternateTime : undefined,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        placement?: string;
        finalTime?: string;
        requestedTime?: string;
        alternateTime?: string;
      };
      if (response.status === 409) {
        setSlotConflict({
          requestedTime: payload.requestedTime || form.time,
          alternateTime: payload.alternateTime || "",
        });
        return;
      }
      if (payload.error === "code_invalid" || payload.error === "code_unavailable" || payload.error === "terms_required") {
        if (choice) setSlotConflict(null);
        setVerificationError(verificationLabels.invalid);
        keepConfirmationOpen = true;
        return;
      }
      if (!response.ok) throw new Error("reservation_failed");
      const finalTime = payload.finalTime || form.time;
      trackEvent("brunch_reservation_submitted", {
        language: locale,
        source: "brunch_reservation_form",
        reservation_service: getReservationService(finalTime),
        placement: payload.placement || "confirmed",
      });
      setMessage({
        kind: "success",
        text:
          payload.placement === "redirected"
            ? labels.redirected(finalTime)
            : payload.placement === "waiting"
              ? labels.waiting
              : labels.success,
      });
      setForm((prev) => ({
        ...defaultForm,
        date: prev.date,
        time: finalTime,
        offerId: prev.offerId,
      }));
      setSlotConflict(null);
      setChallenge(null);
      setEmailCode("");
      setAcceptedTerms(false);
    } catch {
      setMessage({ kind: "error", text: labels.error });
    } finally {
      setSending(false);
      setConfirmOpen(keepConfirmationOpen);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bookingReady) return;
    if (!confirmOpen) {
      trackEvent("brunch_reservation_started", {
        language: locale,
        source: "brunch_reservation_form",
        reservation_service: getReservationService(form.time),
      });
      setSlotConflict(null);
      setVerificationError("");
      setConfirmOpen(true);
      return;
    }
    await sendReservation();
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      className="grid gap-px bg-espresso/10 lg:grid-cols-[0.8fr_1.2fr]"
    >
      <div className="bg-espresso p-8 text-white md:p-10">
        <div className="space-y-6">
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/55">
              {labels.date}
              {loading ? (
                <span role="status">
                  <Loader2 className="h-4 w-4 animate-spin text-gold" aria-hidden="true" />
                  <span className="sr-only">{labels.loading}</span>
                </span>
              ) : null}
            </span>
            <select
              className="w-full border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none focus:border-gold"
              value={form.date}
              disabled={!dateOptions.length}
              onChange={(event) => {
                const date = event.target.value;
                const availableDate = dates.find((item) => item.date === date);
                setForm((prev) => ({ ...prev, date, time: defaultSlot(availableDate) }));
              }}
            >
              {!dateOptions.length ? <option value="">—</option> : null}
              {dateOptions.map((date) => (
                <option key={date} value={date} className="text-espresso">
                  {formatDate(date, locale)}
                </option>
              ))}
            </select>
          </label>
          {datesError ? (
            <div className="text-sm text-white/75">
              <p role="status">{labels.serviceUnavailable}</p>
              <button
                type="button"
                className="mt-2 text-gold underline underline-offset-4"
                onClick={() => {
                  setDatesError(false);
                  setLoading(true);
                  setAvailabilityAttempt((attempt) => attempt + 1);
                }}
              >
                {labels.retry}
              </button>
            </div>
          ) : !loading && !slots.length ? (
            <p className="text-sm text-white/75" role="status">
              {dates.length ? labels.noSlots : labels.noDates}
            </p>
          ) : null}
          {slots.length ? (
            <div>
              <span className="mb-3 block text-xs uppercase tracking-[0.2em] text-white/55">
                {labels.time}
              </span>
              <div className="grid grid-cols-2 gap-3">
                {slots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    className={`border px-4 py-5 text-center font-serif text-3xl transition ${
                      form.time === slot
                        ? "border-gold bg-gold text-white"
                        : "border-white/20 bg-white/5 text-white hover:border-white/50"
                    }`}
                    onClick={() => setForm((prev) => ({ ...prev, time: slot }))}
                  >
                    {slot}
                    {selectedDate?.slotAvailability.find((item) => item.time === slot)?.available === false ? (
                      <span className="mt-1 block font-sans text-[0.6rem] uppercase tracking-[0.18em]">
                        {labels.soldOut}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <PublishedBrunchMenus locale={locale} menus={menus} selectedDate={form.date} />
      </div>

      <div className="min-w-0 bg-white p-8 md:p-10">
        <input type="text" name="companyWebsite" autoComplete="off" tabIndex={-1} hidden />
        <p className="mb-6 text-[0.65rem] font-medium uppercase tracking-[0.3em] text-cafe">
          {labels.detailsTitle}
        </p>
        <div className="grid gap-5">
          <label>
            <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-cafe">
              {labels.fullName}
            </span>
            <input
              className="w-full border border-espresso/15 px-4 py-3 outline-none focus:border-gold"
              required
              autoComplete="name"
              maxLength={120}
              value={form.fullName}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, fullName: event.target.value }))
              }
            />
          </label>
          <div className="grid gap-5 md:grid-cols-2">
            <label>
              <span className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-cafe">
                <Mail className="h-3 w-3" />
                {labels.email}
              </span>
              <input
                className="w-full border border-espresso/15 px-4 py-3 outline-none focus:border-gold"
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                value={form.email}
                onChange={(event) => {
                  setChallenge(null);
                  setEmailCode("");
                  setSlotConflict(null);
                  setForm((prev) => ({ ...prev, email: event.target.value }));
                }}
              />
            </label>
            <label>
              <span className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-cafe">
                <Phone className="h-3 w-3" />
                {labels.phone}
              </span>
              <input
                className="w-full border border-espresso/15 px-4 py-3 outline-none focus:border-gold"
                required
                type="tel"
                autoComplete="tel"
                minLength={5}
                maxLength={40}
                value={form.phone}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, phone: event.target.value }))
                }
              />
            </label>
          </div>
          <label>
            <span className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-cafe">
              <Users className="h-3 w-3" />
              {labels.partySize}
            </span>
            <input
              className="w-full border border-espresso/15 px-4 py-3 outline-none focus:border-gold"
              min="1"
              max="20"
              required
              type="number"
              value={form.partySize}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, partySize: event.target.value }))
              }
            />
          </label>
          <label>
            <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-cafe">
              {labels.offer}
            </span>
            <select
              className="w-full border border-espresso/15 px-4 py-3 outline-none focus:border-gold"
              required
              value={form.offerId}
              disabled={!offer}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  offerId: event.target.value,
                }))
              }
            >
              {offer ? (
                <option value={offer.id}>
                  {formatPublishedOfferLabel(offer, locale)}
                </option>
              ) : <option value="">—</option>}
            </select>
          </label>
          <label>
            <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-cafe">
              {labels.allergies}{" "}
              <span className="text-espresso/40">({labels.optional})</span>
            </span>
            <textarea
              className="min-h-28 w-full border border-espresso/15 px-4 py-3 outline-none focus:border-gold"
              maxLength={1000}
              value={form.allergies}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, allergies: event.target.value }))
              }
            />
          </label>
          {form.allergies.trim() && (
            <label className="flex items-start gap-2 text-sm text-espresso/80">
              <input
                type="checkbox"
                required
                className="mt-1 accent-espresso"
                checked={form.allergyConsent}
                onChange={(event) => setForm((prev) => ({ ...prev, allergyConsent: event.target.checked }))}
              />
              <span>{allergyConsent[locale]}</span>
            </label>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <Link className="underline underline-offset-4" href={`/${locale}/${localizedRoutes.privacy[locale]}`}>
              {legalContent[locale].privacy.title}
            </Link>
            <Link className="underline underline-offset-4" href={`/${locale}/${localizedRoutes.terms[locale]}`}>
              {bookingTermsLinkLabel[locale]}
            </Link>
          </div>
        </div>

        {message ? (
          <div
            className={`mt-6 flex items-start gap-3 border p-4 text-sm ${message.kind === "success" ? "border-emerald-600/20 bg-emerald-50 text-emerald-900" : "border-red-600/20 bg-red-50 text-red-900"}`}
          >
            {message.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4" />
            ) : null}
            <span>{message.text}</span>
          </div>
        ) : null}
        {slotConflict ? (
          <div className="mt-6 border border-gold/35 bg-gold/10 p-5 text-sm text-espresso">
            <h3 className="font-serif text-2xl">{labels.slotFullTitle}</h3>
            <p className="mt-2 text-espresso/75">{labels.slotFullBody}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {slotConflict.alternateTime ? (
                <button
                  type="button"
                  disabled={sending}
                  className="bg-espresso px-4 py-3 text-xs uppercase tracking-[0.2em] text-white disabled:opacity-60"
                  onClick={() => void sendReservation("alternate")}
                >
                  {labels.chooseAlternate(slotConflict.alternateTime)}
                </button>
              ) : (
                <div className="border border-espresso/10 px-4 py-3 text-espresso/60">
                  {labels.noAlternate}
                </div>
              )}
              <button
                type="button"
                disabled={sending}
                className="border border-espresso/20 px-4 py-3 text-xs uppercase tracking-[0.2em] disabled:opacity-60"
                onClick={() => void sendReservation("waitlist")}
              >
                {labels.chooseWaitlist}
              </button>
            </div>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={sending || !bookingReady}
          className="mt-8 inline-flex w-full items-center justify-center bg-espresso px-8 py-4 text-xs font-medium uppercase tracking-[0.25em] text-white transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sending ? labels.sending : labels.submit}
        </button>
        {confirmOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/70 p-4">
            <div className="max-h-[90svh] max-w-lg overflow-y-auto bg-white p-5 text-espresso shadow-2xl sm:p-8">
              <h3 className="font-serif text-3xl">{labels.confirmTitle}</h3>
              <p className="mt-4 text-espresso/75">{labels.confirmBody}</p>
              {offer && (
                <p className="mt-3 text-sm text-espresso/75">
                  {formatDate(form.date, locale)} · {form.time} · {form.partySize} {labels.people}<br />
                  {labels.bookingTotal}{": "}
                  {(offer.pricePerPerson * Number(form.partySize)).toLocaleString(locale, { maximumFractionDigits: 2 })}{" "}
                  {offer.currency === "EUR" ? "€" : offer.currency}
                </p>
              )}
              <p className="mt-3 font-semibold text-espresso">
                {cancellationRule[locale]}
              </p>
              <p className="mt-3 text-sm text-espresso/75">{labels.paymentNote}</p>
              <div className="mt-5 space-y-3 border-t border-espresso/15 pt-4 text-sm">
                <p className="break-all font-medium">{form.email.trim()}</p>
                <p className="text-espresso/75">{currentChallenge ? verificationLabels.sent : verificationLabels.prompt}</p>
                {currentChallenge?.previewCode && (
                  <p className="font-medium">{verificationLabels.demo} · {currentChallenge.previewCode}</p>
                )}
                {currentChallenge && (
                  <label className="block">
                    <span className="mb-1 block">{verificationLabels.field}</span>
                    <input
                      className="w-full border border-espresso/20 px-3 py-2 tracking-widest"
                      value={emailCode}
                      onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => void requestEmailCode()}
                  disabled={codeSending || sending}
                  className="border border-espresso/25 px-4 py-2 hover:bg-linen disabled:opacity-60"
                >
                  {codeSending ? verificationLabels.sending : currentChallenge ? verificationLabels.resend : verificationLabels.send}
                </button>
                {verificationError && <p role="alert" className="text-red-800">{verificationError}</p>}
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1 accent-espresso"
                    checked={acceptedTerms}
                    onChange={(event) => setAcceptedTerms(event.target.checked)}
                  />
                  <span>
                    {verificationLabels.accept}{" "}
                    <Link className="underline underline-offset-4" href={`/${locale}/${localizedRoutes.terms[locale]}`} target="_blank" rel="noopener">
                      {verificationLabels.readTerms}
                    </Link>
                  </span>
                </label>
              </div>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  className="flex-1 border border-espresso/20 px-5 py-3 text-xs uppercase tracking-[0.2em]"
                  onClick={() => setConfirmOpen(false)}
                >
                  {labels.confirmBack}
                </button>
                <button
                  type="submit"
                  disabled={sending || codeSending || !currentChallenge || emailCode.length !== 6 || !acceptedTerms}
                  className="flex-1 bg-espresso px-5 py-3 text-xs uppercase tracking-[0.2em] text-white disabled:opacity-60"
                >
                  {sending ? labels.sending : labels.confirmOk}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </form>
  );
}
