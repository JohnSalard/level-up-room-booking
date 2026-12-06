// Shapes returned by the API. Dates arrive as ISO strings.
export interface Room {
  id: string;
  name: string;
  capacity: number;
  floor: number;
  hasProjector: boolean;
}

export interface Booking {
  id: string;
  roomId: string;
  userId: string;
  title: string;
  attendees: number;
  startAt: string;
  endAt: string;
  status: "confirmed" | "cancelled";
  createdAt: string;
}
