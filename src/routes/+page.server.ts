import { requireUser } from '$lib/server/auth';
import { listSongs } from '$lib/server/songs';

export const load = ({ locals }) => {
	const user = requireUser(locals);
	return { songs: listSongs(user.id) };
};
