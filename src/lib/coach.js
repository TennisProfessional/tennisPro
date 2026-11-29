import { collection, doc, getDoc, onSnapshot, query, runTransaction, setDoc, where } from 'firebase/firestore';
import { db } from '$lib/firebase.js';
import { session } from '$lib/auth.svelte.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

// random coach code
function randomCode() {
	let code = '';
	for (let i = 0; i < 6; i++) {
		code += LETTERS[Math.floor(Math.random() * LETTERS.length)];
	}
	return code;
}

// make a code for this coach
export function createCoachCode() {
	if (session.profile?.coachCode) {
		return Promise.resolve();
	}
	const code = randomCode();
	const uid = session.user.uid;
	const codeRef = doc(db, 'coachCodes', code);

	//check not used
	return runTransaction(db, (t) => {
		return t.get(codeRef).then((snap) => {
			if (snap.exists()) {
				return false;
			}
			t.set(codeRef, { coachId: uid, coachName: session.user.displayName });
			return true;
		});
	}).then((added) => {
		if (!added) {
			return createCoachCode();
		}
		return setDoc(doc(db, 'users', uid), { coachCode: code }, { merge: true });
	});
}

// link this player to a coach
export function linkCoach(code) {
	return getDoc(doc(db, 'coachCodes', code.trim().toUpperCase())).then((snap) => {
		if (!snap.exists()) {
			throw new Error("That code doesn't match a coach.");
		}

		return setDoc(
			doc(db, 'users', session.user.uid),
			{ coachId: snap.data().coachId, coachName: snap.data().coachName },
			{ merge: true }
		);
	});
}

// list this coach's players as they change
export function watchMyPlayers(callback) {
	const myPlayers = query(collection(db, 'users'), where('coachId', '==', session.user.uid));
	return onSnapshot(myPlayers, (snap) => {
		callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
	});
}