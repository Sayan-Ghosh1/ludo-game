export interface FriendlyError {
  message: string;
  needsSetup?: boolean;
  needsAnonAuth?: boolean;
}

export function mapSupabaseError(err: unknown): FriendlyError {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err ?? 'Something went wrong');

  const lower = raw.toLowerCase();

  if (
    lower.includes('anonymous sign-ins are disabled') ||
    lower.includes('anonymous_provider_disabled')
  ) {
    return {
      message:
        'Anonymous guest sign-ins are currently disabled in your Supabase project. Enable "Anonymous Sign-Ins" under Authentication → Providers in your Supabase Dashboard.',
      needsAnonAuth: true,
      needsSetup: true,
    };
  }

  if (
    lower.includes('permission denied for table') ||
    lower.includes('42501')
  ) {
    return {
      message:
        'Your Supabase project needs table read grants for the authenticated role. Open the SQL Setup Guide and run the 6-line Permission Fix SQL in your Supabase SQL Editor.',
      needsSetup: true,
    };
  }

  if (
    lower.includes('could not find the function') ||
    lower.includes('does not exist') ||
    lower.includes('pgrst202') ||
    lower.includes('pgrst205') ||
    lower.includes('42p01') ||
    lower.includes('42883')
  ) {
    return {
      message:
        'The LudoCrown database tables and RPC functions have not been installed in your Supabase project yet. Run the provided SQL migration script in your Supabase SQL Editor.',
      needsSetup: true,
    };
  }

  if (lower.includes('room_not_found') || lower.includes('room not found')) {
    return { message: 'No room was found with that code. Double-check the 6-character code.' };
  }
  if (lower.includes('room_full') || lower.includes('room is full')) {
    return { message: 'This room is already full.' };
  }
  if (lower.includes('game_already_started')) {
    return { message: 'This match has already started and is closed to new players.' };
  }
  if (lower.includes('game_already_finished')) {
    return { message: 'This match has already finished.' };
  }
  if (lower.includes('color_taken')) {
    return { message: 'That color is already taken by another player. Choose another color.' };
  }
  if (lower.includes('not_your_turn')) {
    return { message: 'Please wait — it is another player’s turn.' };
  }
  if (lower.includes('invalid_phase_roll')) {
    return { message: 'You have already rolled the dice. Select a highlighted token to move.' };
  }
  if (lower.includes('invalid_phase_move')) {
    return { message: 'Roll the dice before moving a token.' };
  }
  if (lower.includes('invalid_move')) {
    return { message: 'That token cannot make a legal move with the current dice roll.' };
  }
  if (lower.includes('not_host')) {
    return { message: 'Only the room host can perform this action.' };
  }
  if (lower.includes('min_players_required')) {
    return { message: 'At least 2 players are needed to start the game.' };
  }
  if (lower.includes('stale_state')) {
    return { message: 'Table state updated — resyncing latest board positions.' };
  }
  if (lower.includes('invalid_shot') || lower.includes('invalid_board_state')) {
    return { message: 'That shot could not be validated. Re-align your striker and try again.' };
  }
  if (lower.includes('not_in_room')) {
    return { message: 'You are not a seated player in this room.' };
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return { message: 'Network interruption detected. Check your internet connection and retry.' };
  }

  return { message: raw };
}
