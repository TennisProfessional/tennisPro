import { collection, doc, getDoc, onSnapshot, query, runTransaction, setDoc, where } from 'firebase/firestore';
import { db } from '$lib/firebase.js';
import { session } from '$lib/auth.svelte.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
let askedFor = null;

function randomCode() {
	let code = '';
	for (let i = 0; i < 6; i++) {
		code += LETTERS[Math.floor(Math.random() * LETTERS.length)];
	}
	return code;
}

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

// make a code once for a coach who doesn't have one yet
export function ensureCoachCode() {
	if (!session.profile || session.profile.coachCode || askedFor === session.user.uid) {
		return;
	}
	askedFor = session.user.uid;
	createCoachCode().catch(() => {
		askedFor = null;
	});
}

// list this coach's players as they change
export function watchMyPlayers(callback) {
	const myPlayers = query(collection(db, 'users'), where('coachId', '==', session.user.uid));
	return onSnapshot(myPlayers, (snap) => {
		callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
	});
}

export function initials(name) {
	return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}
