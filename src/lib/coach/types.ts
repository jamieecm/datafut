export type PlayerAvailability = "Disponible" | "Carga alta" | "Lesionado" | "Sancionado";
export type FormationId = "4-3-3" | "4-2-3-1" | "3-5-2" | "5-3-2" | "Personalizada";
export type MatchEventType = "Sustitución" | "Cambio táctico" | "Incidencia";

export type SquadPlayer = {
  id: string;
  name: string;
  number: number;
  position: string;
  minutes: number;
  load: number;
  status: PlayerAvailability;
  role: string;
  rating?: number;
};

export type MatchEvent = {
  id: string;
  minute: number;
  type: MatchEventType;
  description: string;
};

export type SessionPlan = {
  day: string;
  date: string;
  focus: string;
  detail: string;
  duration: number;
  intensity: "Baja" | "Media" | "Alta";
};

export const initialSquad: SquadPlayer[] = [
  { id: "p1", name: "Matías Rojas", number: 1, position: "POR", minutes: 720, load: 68, status: "Disponible", role: "Portero líbero", rating: 7.2 },
  { id: "p2", name: "Benjamín Soto", number: 2, position: "LD", minutes: 610, load: 82, status: "Carga alta", role: "Lateral interior", rating: 6.9 },
  { id: "p3", name: "Tomás Vidal", number: 4, position: "DFC", minutes: 810, load: 74, status: "Disponible", role: "Central de cobertura", rating: 7.4 },
  { id: "p4", name: "Vicente Lagos", number: 5, position: "DFC", minutes: 645, load: 61, status: "Disponible", role: "Central dominante", rating: 7.1 },
  { id: "p5", name: "Nicolás Fuentes", number: 3, position: "LI", minutes: 515, load: 88, status: "Carga alta", role: "Lateral profundo", rating: 6.8 },
  { id: "p6", name: "Diego Araya", number: 6, position: "MCD", minutes: 775, load: 71, status: "Disponible", role: "Pivote organizador", rating: 7.6 },
  { id: "p7", name: "Joaquín Pérez", number: 8, position: "MC", minutes: 690, load: 63, status: "Disponible", role: "Interior llegador", rating: 7.3 },
  { id: "p8", name: "Cristóbal Díaz", number: 10, position: "MC", minutes: 570, load: 79, status: "Disponible", role: "Mediapunta libre", rating: 7.5 },
  { id: "p9", name: "Agustín Vera", number: 11, position: "EI", minutes: 620, load: 67, status: "Disponible", role: "Extremo a pierna cambiada", rating: 7.7 },
  { id: "p10", name: "Martín Leiva", number: 9, position: "DC", minutes: 735, load: 91, status: "Carga alta", role: "Delantero de referencia", rating: 7.9 },
  { id: "p11", name: "Lucas Silva", number: 7, position: "ED", minutes: 490, load: 56, status: "Disponible", role: "Extremo de amplitud", rating: 7.0 },
  { id: "p12", name: "Emiliano Castro", number: 12, position: "POR", minutes: 180, load: 38, status: "Disponible", role: "Portero", rating: 6.8 },
  { id: "p13", name: "Felipe Muñoz", number: 14, position: "DFC", minutes: 245, load: 52, status: "Disponible", role: "Central", rating: 6.9 },
  { id: "p14", name: "Gabriel Torres", number: 16, position: "MC", minutes: 320, load: 49, status: "Disponible", role: "Interior mixto", rating: 7.0 },
  { id: "p15", name: "Renato Pino", number: 17, position: "ED", minutes: 275, load: 46, status: "Disponible", role: "Extremo", rating: 7.1 },
  { id: "p16", name: "Samuel Orellana", number: 19, position: "DC", minutes: 210, load: 59, status: "Disponible", role: "Delantero móvil", rating: 6.8 },
  { id: "p17", name: "Álvaro Reyes", number: 20, position: "LI", minutes: 165, load: 42, status: "Lesionado", role: "Lateral", rating: 6.7 },
  { id: "p18", name: "Ignacio Mora", number: 21, position: "MCD", minutes: 130, load: 43, status: "Sancionado", role: "Pivote", rating: 6.9 },
];

export const initialWeek: SessionPlan[] = [
  { day: "Lun", date: "16 nov", focus: "Recuperación", detail: "Movilidad, descarga y revisión de cargas individuales", duration: 45, intensity: "Baja" },
  { day: "Mar", date: "17 nov", focus: "Salida de presión", detail: "Rondo posicional y progresión ante presión alta", duration: 75, intensity: "Alta" },
  { day: "Mié", date: "18 nov", focus: "Bloque medio", detail: "Distancias entre líneas y presión tras pérdida", duration: 70, intensity: "Media" },
  { day: "Jue", date: "19 nov", focus: "Ataque organizado", detail: "Finalización por bandas y centros atrás", duration: 75, intensity: "Alta" },
  { day: "Vie", date: "20 nov", focus: "ABP + activación", detail: "Córners, faltas laterales y balón parado defensivo", duration: 55, intensity: "Baja" },
  { day: "Sáb", date: "21 nov", focus: "PARTIDO", detail: "Academia FC vs. Unión San Miguel · 16:00", duration: 90, intensity: "Alta" },
  { day: "Dom", date: "22 nov", focus: "Descanso", detail: "Recuperación y seguimiento post-partido", duration: 0, intensity: "Baja" },
];
