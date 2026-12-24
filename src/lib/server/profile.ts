import { suggestedDisplayName } from '#lib/profile.js';
import type { SupabaseClient } from '@supabase/supabase-js';

type OAuthUserForProfile =
	| {
			id: string;
			user_metadata?: Record<string, unknown> | null;
	  }
	| null
	| undefined;

const FALLBACK_NAME = 'Joueur';
const MAX_NAME_LENGTH = 40;

export function autoProfileNameCandidates(user: OAuthUserForProfile): string[] {
	const suggested = suggestedDisplayName(user)
		// eslint-disable-next-line no-control-regex -- retire volontairement les caractères de contrôle d’un pseudo fournisseur.
		.replace(/[\u0000-\u001f\u007f]/g, '')
		.trim();
	const base = suggested.length >= 2 ? suggested.slice(0, MAX_NAME_LENGTH) : FALLBACK_NAME;
	const candidates: string[] = [];
	for (let index = 1; index <= 8; index += 1) {
		const suffix = index === 1 ? '' : `-${index}`;
		const candidate = `${base.slice(0, MAX_NAME_LENGTH - suffix.length)}${suffix}`;
		if (!candidates.includes(candidate)) candidates.push(candidate);
	}
	const randomSuffix = crypto.randomUUID().slice(0, 8);
	candidates.push(`${base.slice(0, MAX_NAME_LENGTH - randomSuffix.length - 1)}-${randomSuffix}`);
	return candidates;
}

// Crée le profil public au premier retour OAuth. En cas de pseudo déjà pris,
// essaie des suffixes puis un suffixe aléatoire. Les erreurs ne bloquent pas la connexion.
export async function ensureProfileForUser(supabase: SupabaseClient, user: OAuthUserForProfile): Promise<boolean> {
	if (!user) return false;
	const { data: existing, error: lookupError } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle();
	if (lookupError) return false;
	if (existing) return true;
	for (const displayName of autoProfileNameCandidates(user)) {
		const { error } = await supabase.from('profiles').insert({ id: user.id, display_name: displayName });
		if (!error) return true;
		if (error.code !== '23505') return false;
		const { data: created } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle();
		if (created) return true;
	}
	return false;
}
