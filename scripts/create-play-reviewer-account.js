/**
 * BREAKING NEWS WALA — Google Play Console Reviewer Account Provisioning Script
 *
 * Creates or updates a normal READER-role test user in Firebase Authentication
 * (and corresponding Firestore `users/{uid}` document) so Google Play Console
 * reviewers can sign in with Email + Password inside both the Android App and WebApp.
 *
 * Prerequisites:
 *   1. In Firebase Console -> Authentication -> Sign-in method:
 *      Enable the "Email/Password" provider.
 *   2. Authenticate using Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS)
 *      or run in an environment with Firebase Admin access to project "breaking-news-wala".
 *
 * Usage (PowerShell):
 *   $env:REVIEWER_EMAIL = "playreview@breakingnewswala.com"
 *   $env:REVIEWER_PASSWORD = "<strong-password-for-play-console>"
 *   node scripts/create-play-reviewer-account.js
 *
 * Security Invariants:
 *   - Role is strictly locked to "READER" (zero Admin / Reporter / Editor permissions).
 *   - Never hardcodes credentials or bypasses authentication rules.
 */

import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

const email = (process.env.REVIEWER_EMAIL || 'playreview@breakingnewswala.com').trim().toLowerCase();
const password = process.env.REVIEWER_PASSWORD || '';
const displayName = process.env.REVIEWER_NAME || 'Google Play Reviewer';

if (!password || password.length < 10) {
  console.error('ERROR: Please set REVIEWER_PASSWORD (minimum 10 characters) before running this script.');
  console.error('Example (PowerShell):');
  console.error('  $env:REVIEWER_EMAIL="playreview@breakingnewswala.com"');
  console.error('  $env:REVIEWER_PASSWORD="YourStrongPassword!2026"');
  console.error('  node scripts/create-play-reviewer-account.js');
  process.exit(1);
}

const projectId = firebaseConfig.projectId || 'breaking-news-wala';
const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';

const app = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: applicationDefault(),
      projectId,
    });

const auth = getAuth(app);
const db = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);

async function main() {
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    userRecord = await auth.updateUser(userRecord.uid, {
      password,
      displayName,
      emailVerified: true,
      disabled: false,
    });
    console.log(`[UPDATED] Existing Firebase Auth user updated: ${email} (uid=${userRecord.uid})`);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      userRecord = await auth.createUser({
        email,
        password,
        displayName,
        emailVerified: true,
        disabled: false,
      });
      console.log(`[CREATED] New Firebase Auth reviewer user created: ${email} (uid=${userRecord.uid})`);
    } else {
      throw err;
    }
  }

  // Strictly provision as READER role in Firestore (zero elevated privileges)
  const userRef = db.collection('users').doc(userRecord.uid);

  const existing = await userRef.get();
  if (!existing.exists) {
    await userRef.set({
      uid: userRecord.uid,
      email,
      displayName,
      role: 'READER',
      district: 'भोपाल',
      coins: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log(`[FIRESTORE] Created users/${userRecord.uid} with role=READER`);
  } else {
    await userRef.set(
      {
        displayName,
        email,
        role: 'READER',
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`[FIRESTORE] Ensured users/${userRecord.uid} has role=READER`);
  }

  console.log('\nDone! Share this Email + Password ONLY in Google Play Console -> App content -> App access.');
}

main().catch((err) => {
  console.error('Failed to provision reviewer account:', err?.message || err);
  process.exit(1);
});
