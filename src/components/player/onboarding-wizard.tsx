"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowLeft,
  Camera,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  Star,
} from "lucide-react";

import { createClient } from "@/src/lib/supabase/client";

import PlayerCard, {
  type PlayerPosition,
  type PlayerStats,
} from "@/src/components/player/player-card";
import {
  calculatePlayerRating,
  getPlayerPositionName,
  isPlayerPosition,
  type PlayerAttributes,
  type PlayerRarity,
} from "@/src/lib/player/rating";
import { removeImageBackground } from "@/src/lib/player/remove-image-background";
import { prepareAvatarImage } from "@/src/lib/player/prepare-avatar-image";

type OnboardingProps = {
  initialNickname: string;
  initialPosition: string;
  initialSecondaryPositions: string[];
  initialAvatar: string;
  teamName: string;
  teamLogo: string;
  teamPrimaryColor?: string;
};

function getErrorMessage(error: unknown): string | null {
  if (error instanceof Error) return error.message;

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return null;
}

function createUploadId(): string {
  const cryptoApi = globalThis.crypto;

  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  if (typeof cryptoApi?.getRandomValues === "function") {
    const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function isMissingColumnError(error: unknown, column: string): boolean {
  if (typeof error !== "object" || error === null) return false;

  const errorDetails = error as Record<string, unknown>;
  const details = ["message", "details", "hint"]
    .map((key) =>
      typeof errorDetails[key] === "string" ? errorDetails[key] : ""
    )
    .join(" ")
    .toLowerCase();
  const code = typeof errorDetails.code === "string" ? errorDetails.code : "";

  return (
    details.includes(column.toLowerCase()) &&
    (details.includes("column") || details.includes("schema cache") || code === "42703")
  );
}

type PositionOption = {
  code: PlayerPosition;
  description: string;
};

const positions: PositionOption[] = [
  // --- ARQUERO ---
  {
    code: "POR",
    description: "El último hombre y guardián del arco.",
  },
  
  // --- DEFENSAS ---
  {
    code: "DFC",
    description: "Sólido en la marca y el juego aéreo.",
  },
  {
    code: "LI",
    description: "Velocidad y cobertura por la banda zurda.",
  },
  {
    code: "LD",
    description: "Desborde y seguridad por la banda diestra.",
  },

  // --- MEDIOCAMPISTAS ---
  {
    code: "MCD",
    description: "El equilibrio, quite y salida limpia.",
  },
  {
    code: "MC",
    description: "Control del ritmo, pase y despliegue.",
  },
  {
    code: "MCO",
    description: "Visión de juego, último pase y gol.",
  },
  {
    code: "MI",
    description: "Recorrido y llegada por la banda izquierda.",
  },
  {
    code: "MD",
    description: "Recorrido y llegada por la banda derecha.",
  },

  // --- DELANTEROS ---
  {
    code: "EI",
    description: "Desequilibrio, diagonal y remate.",
  },
  {
    code: "ED",
    description: "Desborde, velocidad y centros precisos.",
  },
  {
    code: "DC",
    description: "Olfato goleador y referencia de ataque.",
  },
];

const pitchCoordinates: Record<PlayerPosition, { x: number; y: number }> = {
  POR: { x: 50, y: 91 },
  DFC: { x: 50, y: 77 },
  LI: { x: 18, y: 74 },
  LD: { x: 82, y: 74 },
  MCD: { x: 50, y: 62 },
  MC: { x: 50, y: 48 },
  MCO: { x: 50, y: 33 },
  MI: { x: 18, y: 47 },
  MD: { x: 82, y: 47 },
  EI: { x: 19, y: 22 },
  DC: { x: 50, y: 20 },
  ED: { x: 81, y: 22 },
};

const initialStats: PlayerStats = {
  overall: 50,
  pace: 50,
  shooting: 50,
  passing: 50,
  dribbling: 50,
  defending: 50,
  physical: 50,
};

export default function OnboardingWizard({
  initialNickname,
  initialPosition,
  initialSecondaryPositions,
  initialAvatar,
  teamName,
  teamLogo,
  teamPrimaryColor,
}: OnboardingProps) {
  const router = useRouter();

  const [step, setStep] = useState(1);

  const [nickname, setNickname] = useState(initialNickname);
  
  // Posiciones seleccionadas (máximo 3) y la posición principal
  const [selectedPositions, setSelectedPositions] = useState<PlayerPosition[]>(() => {
    const secondaryPositions = initialSecondaryPositions
      .filter(isPlayerPosition)
      .filter((position) => position !== initialPosition)
      .slice(0, 2);

    return [
      ...(isPlayerPosition(initialPosition) ? [initialPosition] : []),
      ...secondaryPositions,
    ];
  });
  const [primaryPosition, setPrimaryPosition] = useState<PlayerPosition | "">(
    isPlayerPosition(initialPosition) ? initialPosition : ""
  );

  const [avatar, setAvatar] = useState(initialAvatar);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState(initialAvatar);
  const [backgroundRemoved, setBackgroundRemoved] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [processingBackground, setProcessingBackground] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(false);
  const [cardRevealed, setCardRevealed] = useState(false);
  const [secondaryPositionsSaved, setSecondaryPositionsSaved] = useState(true);

  const [playerStats, setPlayerStats] =
    useState<PlayerStats>(initialStats);

  const [rarity, setRarity] = useState<PlayerRarity>("BRONZE");

  useEffect(() => {
    return () => {
      if (photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  useEffect(() => {
    if (!created) return;

    const revealDelay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 1600;
    const revealTimer = window.setTimeout(() => setCardRevealed(true), revealDelay);
    return () => window.clearTimeout(revealTimer);
  }, [created]);

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    if (preparingPhoto || processingBackground || loading) return;
    setError("");

    const file = e.target.files?.[0];
    if (!file) return;
    e.currentTarget.value = "";
    setPreparingPhoto(true);

    try {
      const preparedPhoto = await prepareAvatarImage(file);
      setPhoto(preparedPhoto);
      setPhotoPreview(URL.createObjectURL(preparedPhoto));
      setBackgroundRemoved(false);
    } catch (photoError) {
      setError(
        getErrorMessage(photoError) ??
          "No se pudo preparar la fotografía. Prueba con una imagen JPG, PNG, WEBP o HEIC."
      );
    } finally {
      setPreparingPhoto(false);
    }
  }

  async function handleRemoveBackground() {
    if (!photo || processingBackground || preparingPhoto) return;

    setError("");
    setProcessingBackground(true);

    try {
      const processedPhoto = await removeImageBackground(photo);
      const processedPreview = URL.createObjectURL(processedPhoto);
      setPhotoPreview(processedPreview);
      setPhoto(processedPhoto);
      setBackgroundRemoved(true);
    } catch (processingError) {
      setError(
        getErrorMessage(processingError) ??
          "No se pudo quitar el fondo. Comprueba tu conexión e inténtalo de nuevo."
      );
    } finally {
      setProcessingBackground(false);
    }
  }

  function handlePositionToggle(code: PlayerPosition) {
    setError("");

    if (selectedPositions.includes(code)) {
      // Si ya está seleccionada, la quitamos
      const updated = selectedPositions.filter((p) => p !== code);
      setSelectedPositions(updated);

      // Si quitamos la principal, reasignamos la principal si queda alguna
      if (primaryPosition === code) {
        setPrimaryPosition(updated.length > 0 ? updated[0] : "");
      }
    } else {
      // Si no está seleccionada, validamos el límite de 3
      if (selectedPositions.length >= 3) {
        setError("Solo puedes seleccionar un máximo de 3 posiciones.");
        return;
      }

      const updated = [...selectedPositions, code];
      setSelectedPositions(updated);

      // Si es la primera que selecciona, la marcamos como principal automáticamente
      if (!primaryPosition) {
        setPrimaryPosition(code);
      }
    }
  }

  function nextStep() {
    setError("");

    if (step === 1) {
      const cleanNickname = nickname.trim();

      if (cleanNickname.length < 3) {
        setError("Tu apodo debe tener al menos 3 caracteres.");
        return;
      }

      if (cleanNickname.length > 20) {
        setError("Tu apodo no puede superar los 20 caracteres.");
        return;
      }
    }

    if (step === 2) {
      if (selectedPositions.length === 0) {
        setError("Selecciona al menos una posición en el campo.");
        return;
      }
      if (!primaryPosition) {
        setError("Debes definir cuál es tu posición principal.");
        return;
      }
      if (!selectedPositions.includes(primaryPosition)) {
        setError("Tu posición principal debe estar entre las posiciones seleccionadas.");
        return;
      }
    }

    setStep((current) => Math.min(current + 1, 3));
  }

  function previousStep() {
    setError("");
    setStep((current) => Math.max(current - 1, 1));
  }

  async function createPlayerCard() {
    setError("");

    if (
      selectedPositions.length < 1 ||
      selectedPositions.length > 3 ||
      !isPlayerPosition(primaryPosition) ||
      !selectedPositions.includes(primaryPosition)
    ) {
      setStep(2);
      setError("Selecciona hasta 3 posiciones y define una como principal.");
      return;
    }

    if (!photoPreview) {
      setError("Selecciona una fotografía para crear tu carta.");
      return;
    }

    setLoading(true);

    let uploadedPath: string | null = null;
    let currentStep = "verificar la sesión";

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Tu sesión ha expirado. Inicia sesión nuevamente.");
      }

      let finalAvatar = avatar;

      if (photo) {
        currentStep = "subir la fotografía";
        const extension = photo.type === "image/png"
          ? "png"
          : photo.type === "image/webp"
            ? "webp"
            : "jpg";

        const filePath = `${user.id}/${createUploadId()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("player-avatars")
          .upload(filePath, photo, {
            contentType: photo.type,
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) throw uploadError;

        uploadedPath = filePath;

        const { data: publicData } = supabase.storage
          .from("player-avatars")
          .getPublicUrl(filePath);

        finalAvatar = publicData.publicUrl;
      }

      if (!finalAvatar) {
        throw new Error("Debes subir una fotografía para tu Player Card.");
      }

      if (!isPlayerPosition(primaryPosition)) {
        throw new Error("Debes seleccionar una posición principal válida.");
      }
      const selectedPrimaryPosition = primaryPosition;

      currentStep = "preparar el perfil del jugador";
      const { error: profileSeedError } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            nickname: nickname.trim(),
            position: selectedPrimaryPosition,
            onboarding_completed: false,
          },
          { onConflict: "id" }
        );

      if (profileSeedError) throw profileSeedError;

      currentStep = "cargar las estadísticas iniciales";
      const { data: initialStats, error: statsError } = await supabase
        .from("player_stats")
        .select(
          "pace, shooting, passing, dribbling, defending, physical"
        )
        .eq("player_id", user.id)
        .maybeSingle();

      if (statsError) throw statsError;
      let stats = initialStats;

      if (!stats) {
        currentStep = "crear las estadísticas iniciales";
        const { data: createdStats, error: createStatsError } = await supabase.rpc(
          "initialize_player_stats"
        );

        if (createStatsError?.code === "PGRST202" || createStatsError?.code === "42883") {
          throw new Error(
            "Falta aplicar supabase/migrations/20261215_player_stats_permissions.sql en Supabase."
          );
        }
        if (createStatsError) throw createStatsError;
        if (!createdStats || typeof createdStats !== "object" || Array.isArray(createdStats)) {
          throw new Error("Supabase no devolvió las estadísticas iniciales del jugador.");
        }

        stats = createdStats as NonNullable<typeof initialStats>;
      }

      if (!stats) {
        throw new Error("No fue posible calcular la valoración del jugador.");
      }

      const attributes: PlayerAttributes = {
        pace: stats.pace,
        shooting: stats.shooting,
        passing: stats.passing,
        dribbling: stats.dribbling,
        defending: stats.defending,
        physical: stats.physical,
      };
      const rating = calculatePlayerRating(selectedPrimaryPosition, attributes);

      currentStep = "guardar el perfil";
      // Save the avatar URL and primary position in the profile row.
      const profileUpdate = {
        id: user.id,
        nickname: nickname.trim(),
        position: primaryPosition,
        secondary_positions: selectedPositions.filter((p) => p !== primaryPosition),
        avatar_url: finalAvatar,
        onboarding_completed: true,
      };
      let { data: savedProfile, error: profileError } = await supabase
        .from("profiles")
        .upsert(profileUpdate, { onConflict: "id" })
        .select("avatar_url")
        .maybeSingle();

      if (profileError && isMissingColumnError(profileError, "secondary_positions")) {
        console.warn(
          "La columna secondary_positions no existe; se guardará la posición principal y la fotografía."
        );
        setSecondaryPositionsSaved(false);

        const { data, error } = await supabase
          .from("profiles")
          .upsert({
            id: user.id,
            nickname: profileUpdate.nickname,
            position: profileUpdate.position,
            avatar_url: profileUpdate.avatar_url,
            onboarding_completed: profileUpdate.onboarding_completed,
          }, { onConflict: "id" })
          .select("avatar_url")
          .maybeSingle();

        savedProfile = data;
        profileError = error;
      }

      if (profileError) throw profileError;
      if (!savedProfile || savedProfile.avatar_url !== finalAvatar) {
        throw new Error("El perfil no confirmó el guardado de la fotografía.");
      }

      setPlayerStats({ ...rating.attributes, overall: rating.overall });

      setRarity(rating.rarity);
      setAvatar(finalAvatar);
      setPhotoPreview(finalAvatar);
      setCreated(true);

    } catch (err) {
      if (uploadedPath) {
        try {
          const supabase = createClient();
          const { error: cleanupError } = await supabase.storage
            .from("player-avatars")
            .remove([uploadedPath]);
          if (cleanupError) {
            console.warn("No se pudo limpiar la fotografía temporal.", cleanupError);
          }
        } catch (cleanupError) {
          console.warn("No se pudo limpiar la fotografía temporal.", cleanupError);
        }
      }

      const errorMessage = getErrorMessage(err);
      const uploadBucketMissing =
        currentStep === "subir la fotografía" &&
        errorMessage?.toLowerCase().includes("bucket not found");
      setError(
        uploadBucketMissing
          ? "Falta crear el bucket player-avatars en Supabase. Aplica la migración supabase/migrations/20261201_create_player_avatars_bucket.sql y vuelve a intentarlo."
          : errorMessage
            ? `No fue posible ${currentStep}: ${errorMessage}`
            : `No fue posible ${currentStep}.`
      );
    } finally {
      setLoading(false);
    }
  }

  // Final card screen.
  if (created) {
    return (
      <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#090D09] px-4 py-10 text-white sm:px-6">
        <div className="pointer-events-none absolute -left-40 top-1/4 h-[400px] w-[400px] rounded-full bg-[#00CFE8]/10 blur-[130px]" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[400px] w-[400px] rounded-full bg-[#00CFE8]/10 blur-[150px]" />

        <div className="relative z-10 w-full max-w-[440px]">
          <div className="success-copy-enter mb-2 text-center">
            <p className="text-xs font-black tracking-[0.3em] text-[#00CFE8]">
              {teamName.toUpperCase()}
            </p>
            <h1 className="mt-3 text-3xl font-black uppercase sm:text-4xl">
              ¡TU CARTA ESTÁ LISTA!
            </h1>
            <p className="mt-3 text-sm text-gray-400">
              Bienvenido al equipo, {nickname}.
            </p>
          </div>

          <div className={`card-reveal-stage ${cardRevealed ? "is-revealed" : ""}`}>
            <div className="reveal-envelope" aria-hidden="true">
              <div className="envelope-back" />
              <div className="envelope-flap" />
              <div className="envelope-front" />
              <span className="envelope-seal">AF</span>
            </div>

            <div
              className={`revealed-card ${cardRevealed ? "is-revealed" : ""}`}
              aria-hidden={!cardRevealed}
            >
              <PlayerCard
                nickname={nickname}
                position={primaryPosition as PlayerPosition}
                avatarUrl={avatar}
                stats={playerStats}
                teamName={teamName}
                teamLogoUrl={teamLogo}
                teamPrimaryColor={teamPrimaryColor}
                rarity={rarity}
              />
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-[#00CFE8]/20 bg-[#00CFE8]/5 p-4 text-center">
            <Sparkles className="mx-auto mb-2 text-[#00CFE8]" size={22} />
            <p className="font-bold">Tu historia comienza hoy.</p>
            <p className="mt-1 text-xs text-gray-400">
              Esta es tu primera carta. Posición principal: {primaryPosition}.
            </p>
          </div>

          {!secondaryPositionsSaved && selectedPositions.length > 1 && (
            <p className="mt-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.06] p-3 text-center text-xs leading-5 text-amber-100/80">
              La fotografía y tu posición principal quedaron guardadas. Las posiciones secundarias no se guardaron porque tu perfil aún no tiene ese campo.
            </p>
          )}

          <button
            onClick={() => {
              router.replace("/dashboard");
              router.refresh();
            }}
            className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#00CFE8] font-black uppercase tracking-wide text-black transition hover:bg-[#28D9EC]"
          >
            Entrar a mi dashboard
            <ArrowRight size={20} />
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090D09] px-4 py-10 text-white sm:px-6">
      {/* Destellos de luz ambiental de fondo */}
      <div className="pointer-events-none absolute -left-40 top-1/4 h-[400px] w-[400px] rounded-full bg-[#00CFE8]/10 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[400px] w-[400px] rounded-full bg-[#00CFE8]/10 blur-[150px]" />

      <div className="relative z-10 w-full max-w-[440px]">
        {/* Cabecera / Identidad uniforme con Login */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-4 h-20 w-20 overflow-hidden rounded-full bg-white shadow-[0_0_30px_rgba(0, 207, 232,0.25)]">
            {teamLogo ? <img src={teamLogo} alt={`Escudo de ${teamName}`} className="mb-4 h-20 w-20 rounded-full bg-white object-contain p-1 shadow-[0_0_30px_rgba(0, 207, 232,0.25)]"/> : <Image
              src="/datafut-logo.png"
              alt="Datafut"
              fill
              priority
              className="scale-[1.331] object-contain"
              sizes="80px"
            />}
          </div>

          <h1 className="text-xl font-black uppercase tracking-tight">
            {teamName}
          </h1>
          <p className="mt-1 text-xs font-bold tracking-[0.25em] text-[#00CFE8]">
            CREA TU IDENTIDAD
          </p>
        </div>

        {/* Progress */}
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#00CFE8]">
              PASO {step} DE 3
            </span>
            <span className="text-[11px] text-gray-500">
              {Math.round((step / 3) * 100)}% COMPLETADO
            </span>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((number) => (
              <div
                key={number}
                className={`h-1.5 flex-1 rounded-full transition ${
                  number <= step ? "bg-[#00CFE8]" : "bg-white/10"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Main form card */}
        <div className="rounded-3xl border border-white/10 bg-[#0D150D]/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          {/* Step 1 */}
          {step === 1 && (
            <div>
              <div className="mb-6 flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#00CFE8]/10 text-[#00CFE8]">
                  <UserRound size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-black uppercase">¿CÓMO TE LLAMAMOS?</h2>
                </div>
              </div>
              
              <div className="mt-4">
                <label htmlFor="nickname" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-300">
                  Nombre futbolístico
                </label>
                <div className="relative">
                  <UserRound
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                  />
                  <input
                    id="nickname"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Ingresa tu nombre o apodo"
                    maxLength={20}
                    autoFocus
                    className="h-12 w-full rounded-xl border border-white/10 bg-[#111711] pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-[#00CFE8] focus:ring-2 focus:ring-[#00CFE8]/10"
                  />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-gray-500">
                  <span>Entre 3 y 20 caracteres</span>
                  <span>{nickname.length}/20</span>
                </div>
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div>
              <div className="mb-6 flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#00CFE8]/10 text-[#00CFE8]">
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-black uppercase">TUS POSICIONES</h2>
                  <p className="text-xs text-gray-400">Hasta 3 posiciones</p>
                </div>
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">
                Toca las zonas del campo para elegir hasta 3 posiciones. Tu primera selección será la principal.
              </p>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-[#111711] p-3 text-xs border border-white/5">
                <span className="text-gray-400">Seleccionadas: <strong className="text-white">{selectedPositions.length}/3</strong></span>
                <span className="text-gray-400">Principal: <strong className="text-[#00CFE8]">{primaryPosition || "Ninguna"}</strong></span>
              </div>

              <div
                aria-label="Cancha vertical: selecciona una posición"
                className="relative mx-auto mt-4 aspect-[4/5] w-full max-w-[360px] overflow-hidden rounded-2xl border border-white/50 bg-[#14532d]"
              >
                <div aria-hidden="true" className="pointer-events-none absolute inset-[4%] rounded-[12%] border border-white/55" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-[25%] top-[4%] h-[16%] border border-t-0 border-white/55" />
                <div aria-hidden="true" className="pointer-events-none absolute left-[38%] top-[4%] h-[5%] w-[24%] rounded-b-sm border border-t-0 border-white/55" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-[25%] bottom-[4%] h-[16%] border border-b-0 border-white/55" />
                <div aria-hidden="true" className="pointer-events-none absolute bottom-[4%] left-[38%] h-[5%] w-[24%] rounded-t-sm border border-b-0 border-white/55" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-[4%] top-1/2 border-t border-white/55" />
                <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[19%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/55" />
                <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/30" />

                {positions.map((item) => {
                  const isSelected = selectedPositions.includes(item.code);
                  const isPrimary = primaryPosition === item.code;
                  const coordinates = pitchCoordinates[item.code];

                  return (
                    <button
                      key={item.code}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${item.code}, ${getPlayerPositionName(item.code)}${isPrimary ? ", posición principal" : isSelected ? ", seleccionada" : ""}`}
                      title={`${item.code} · ${getPlayerPositionName(item.code)}`}
                      onClick={() => handlePositionToggle(item.code)}
                      className="absolute z-10 flex min-h-[50px] min-w-12 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-start rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      style={{ left: `${coordinates.x}%`, top: `${coordinates.y}%` }}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 block h-[18px] w-[18px] rounded-full border-2 transition ${
                          isPrimary
                            ? "border-amber-100 bg-amber-300 shadow-[0_0_14px_rgba(252,211,77,.7)]"
                            : isSelected
                              ? "border-white bg-[#00CFE8] shadow-[0_0_13px_rgba(0, 207, 232,.75)]"
                              : "border-white bg-white/20 shadow-[0_0_10px_rgba(255,255,255,.4)] hover:bg-white/60"
                        }`}
                      />
                      <span
                        className={`mt-1 rounded px-1 text-[10px] font-black leading-4 tracking-wide ${
                          isPrimary
                            ? "bg-amber-300 text-[#241806]"
                            : isSelected
                              ? "bg-[#00CFE8] text-[#061A2A]"
                              : "bg-[#0b1010]/80 text-white"
                        }`}
                      >
                        {item.code}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] text-gray-300" aria-label="Leyenda de posiciones">
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border border-amber-100 bg-amber-300" />Principal</span>
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border border-white bg-[#00CFE8]" />Seleccionada</span>
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border border-white bg-white/20" />Disponible</span>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {selectedPositions.map((code) => {
                  const item = positions.find((position) => position.code === code);
                  if (!item) return null;
                  const isPrimary = primaryPosition === code;

                  return (
                    <div
                      key={code}
                      className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#111711] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-black text-white">
                          {code} · {getPlayerPositionName(code)}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-gray-500">{item.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPrimaryPosition(code);
                          setError("");
                        }}
                        aria-label={isPrimary ? `${code} es la posición principal` : `Hacer ${code} la posición principal`}
                        aria-pressed={isPrimary}
                        className={`flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-[9px] font-black uppercase transition ${
                          isPrimary
                            ? "bg-amber-300 text-[#241806]"
                            : "bg-white/[0.06] text-gray-400 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Star size={11} className={isPrimary ? "fill-current" : ""} />
                        {isPrimary ? "Principal" : "Elegir"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div>
              <div className="mb-6 flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#00CFE8]/10 text-[#00CFE8]">
                  <Camera size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-black uppercase">FOTOGRAFÍA</h2>
                  <p className="text-xs text-gray-400">Retrato de tu carta</p>
                </div>
              </div>
              <p className="text-xs text-gray-400">
                Sube una fotografía para crear el retrato de tu Player Card.
              </p>

              <label
                htmlFor="avatar"
                className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#00CFE8]/40 bg-[#111711] p-6 transition hover:border-[#00CFE8] hover:bg-[#00CFE8]/5"
              >
                {photoPreview ? (
                  <Image
                    src={photoPreview}
                    alt="Vista previa de la fotografía"
                    width={112}
                    height={144}
                    unoptimized
                    className="mb-4 h-36 w-28 rounded-xl border border-[#00CFE8]/30 object-cover shadow-md"
                  />
                ) : (
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#00CFE8]/10 text-[#00CFE8]">
                    <Upload size={28} />
                  </div>
                )}
                <span className="text-xs font-bold text-white">
                  {photoPreview ? "Cambiar fotografía" : "Seleccionar fotografía"}
                </span>
                <span className="mt-1 text-center text-[10px] text-gray-500">
                  JPG, PNG, WEBP o HEIC · Máximo 20 MB
                </span>
                <input
                  id="avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
                  onChange={handlePhotoChange}
                  disabled={preparingPhoto || processingBackground || loading}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={handleRemoveBackground}
                disabled={!photo || backgroundRemoved || processingBackground || preparingPhoto || loading}
                className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#00CFE8]/30 bg-[#00CFE8]/5 px-4 text-xs font-bold text-[#55E8F4] transition hover:bg-[#00CFE8]/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles size={15} />
                {preparingPhoto
                  ? "OPTIMIZANDO FOTO..."
                  : processingBackground
                    ? "QUITANDO EL FONDO..."
                  : backgroundRemoved
                    ? "FONDO ELIMINADO"
                    : "QUITAR FONDO DE LA FOTO"}
              </button>
              <p className="mt-2 text-center text-[10px] text-gray-500">
                Se procesa en este dispositivo. La primera vez se descargan los recursos del modelo.
              </p>

              <div className="mt-4 rounded-xl border border-white/5 bg-white/[0.03] p-3">
                <p className="text-[11px] leading-relaxed text-gray-400">
                  Consejo: utiliza una fotografía frontal, con buena iluminación y donde tu rostro sea claramente visible.
                </p>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300"
            >
              {error}
            </div>
          )}

          {/* Navigation */}
          <div className="mt-6 flex gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={previousStep}
                disabled={loading}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 font-bold text-gray-300 transition hover:bg-white/5 disabled:opacity-50 text-xs"
              >
                <ArrowLeft size={16} />
                Atrás
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={nextStep}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#00CFE8] text-xs font-black uppercase tracking-wide text-black shadow-[0_5px_20px_rgba(0, 207, 232,0.2)] transition-all hover:-translate-y-0.5 hover:bg-[#28D9EC]"
              >
                Continuar
                <ArrowRight size={18} />
              </button>
            ) : (
              <button
                type="button"
                onClick={createPlayerCard}
                disabled={loading || preparingPhoto || processingBackground || !photoPreview}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#00CFE8] text-xs font-black uppercase tracking-wide text-black shadow-[0_5px_20px_rgba(0, 207, 232,0.2)] transition-all hover:-translate-y-0.5 hover:bg-[#28D9EC] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {preparingPhoto
                  ? "OPTIMIZANDO FOTO..."
                  : processingBackground
                    ? "PROCESANDO FOTO..."
                    : loading
                      ? "CREANDO..."
                      : "CREAR MI CARTA"}
                {!loading && !processingBackground && <Sparkles size={16} />}
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] text-gray-500">
          <p className="mt-4 text-center text-[11px] text-gray-600">
            © 2027 Academia Fútbol.<br />Todos los derechos reservados.
          </p>
        </div>
      </div>
    </main>
  );
}
