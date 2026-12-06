import { setFavouriteAction } from "@/app/actions";
import { ActionButton } from "./ActionButton";

export function FavouriteButton({ roomId, roomName, favourite }: { roomId: string; roomName: string; favourite: boolean }) {
  return (
    <ActionButton
      action={setFavouriteAction.bind(null, roomId, !favourite)}
      className={`icon-button favourite${favourite ? " is-on" : ""}`}
      label={favourite ? `Remove ${roomName} from favourites` : `Add ${roomName} to favourites`}
      pressed={favourite}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path
          d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"
          fill={favourite ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </ActionButton>
  );
}
