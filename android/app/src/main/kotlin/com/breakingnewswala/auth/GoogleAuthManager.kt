package com.breakingnewswala.auth

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.NoCredentialException
import com.breakingnewswala.R
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthInvalidCredentialsException
import com.google.firebase.auth.FirebaseAuthInvalidUserException
import com.google.firebase.auth.FirebaseAuthUserCollisionException
import com.google.firebase.auth.FirebaseAuthWeakPasswordException
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

class GoogleAuthManager(private val appContext: Context) {

    private val auth: FirebaseAuth by lazy(LazyThreadSafetyMode.NONE) {
        FirebaseAuth.getInstance()
    }
    private val credentialManager: CredentialManager by lazy(LazyThreadSafetyMode.NONE) {
        CredentialManager.create(appContext)
    }

    val currentUser: FirebaseUser?
        get() = auth.currentUser

    fun authStateFlow(): Flow<FirebaseUser?> = callbackFlow {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            trySend(firebaseAuth.currentUser)
        }
        auth.addAuthStateListener(listener)
        awaitClose { auth.removeAuthStateListener(listener) }
    }

    suspend fun attemptAutoSignIn(activity: Activity): Result<FirebaseUser> {
        return try {
            val webClientId = appContext.getString(R.string.default_web_client_id)
            val googleIdOption = GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(true)
                .setServerClientId(webClientId)
                .setAutoSelectEnabled(true)
                .build()

            val request = GetCredentialRequest.Builder()
                .addCredentialOption(googleIdOption)
                .build()

            val result = credentialManager.getCredential(activity, request)
            val credential = result.credential
            if (credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
                val firebaseCredential =
                    GoogleAuthProvider.getCredential(googleIdTokenCredential.idToken, null)
                val authResult = auth.signInWithCredential(firebaseCredential).await()
                val user = authResult.user
                    ?: return Result.failure(IllegalStateException("Google साइन-इन पूरा नहीं हो सका।"))
                Result.success(user)
            } else {
                Result.failure(IllegalStateException("अमान्य क्रेडेंशियल प्रकार प्राप्त हुआ।"))
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: NoCredentialException) {
            Result.failure(e)
        } catch (e: Exception) {
            Log.d("GoogleAuthManager", "Silent sign-in skipped: ${e.message}")
            Result.failure(e)
        }
    }

    suspend fun signInWithGoogle(activity: Activity): Result<FirebaseUser> {
        return try {
            val webClientId = appContext.getString(R.string.default_web_client_id)
            val signInOption = GetSignInWithGoogleOption.Builder(webClientId)
                .build()

            val request = GetCredentialRequest.Builder()
                .addCredentialOption(signInOption)
                .build()

            val result = credentialManager.getCredential(activity, request)
            val credential = result.credential
            if (credential is CustomCredential &&
                credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
            ) {
                val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
                val firebaseCredential =
                    GoogleAuthProvider.getCredential(googleIdTokenCredential.idToken, null)
                val authResult = auth.signInWithCredential(firebaseCredential).await()
                val user = authResult.user
                    ?: return Result.failure(IllegalStateException("Firebase उपयोगकर्ता प्राप्त नहीं हुआ।"))
                Result.success(user)
            } else {
                Result.failure(IllegalStateException("Google ID टोकन प्राप्त नहीं हो सका।"))
            }
        } catch (e: GetCredentialCancellationException) {
            Result.failure(IllegalStateException("साइन-इन रद्द किया गया। पुनः प्रयास करें।"))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e("GoogleAuthManager", "Google Sign-In failed", e)
            Result.failure(e)
        }
    }

    suspend fun signInWithEmailPassword(email: String, password: String): Result<FirebaseUser> {
        val cleanEmail = email.trim()
        if (cleanEmail.isBlank() || password.isBlank()) {
            return Result.failure(IllegalArgumentException("कृपया ईमेल आईडी और पासवर्ड दोनों दर्ज करें।"))
        }
        return try {
            val authResult = auth.signInWithEmailAndPassword(cleanEmail, password).await()
            val user = authResult.user
                ?: return Result.failure(IllegalStateException("साइन-इन पूरा नहीं हो सका। पुनः प्रयास करें।"))
            Result.success(user)
        } catch (e: CancellationException) {
            throw e
        } catch (e: FirebaseAuthInvalidUserException) {
            Result.failure(IllegalStateException("यह ईमेल आईडी पंजीकृत नहीं है। कृपया सही ईमेल दर्ज करें या नया खाता बनाएं।"))
        } catch (e: FirebaseAuthInvalidCredentialsException) {
            Result.failure(IllegalStateException("गलत ईमेल आईडी या पासवर्ड। कृपया पुनः जांचकर प्रयास करें।"))
        } catch (e: Exception) {
            Log.e("GoogleAuthManager", "Email Sign-In failed", e)
            Result.failure(
                IllegalStateException(
                    e.localizedMessage ?: "ईमेल साइन-इन असफल रहा। कृपया पुनः प्रयास करें।"
                )
            )
        }
    }

    suspend fun registerWithEmailPassword(email: String, password: String): Result<FirebaseUser> {
        val cleanEmail = email.trim()
        if (cleanEmail.isBlank() || password.length < 6) {
            return Result.failure(
                IllegalArgumentException("कृपया मान्य ईमेल और कम से कम 6 अक्षरों का पासवर्ड दर्ज करें।")
            )
        }
        return try {
            val authResult = auth.createUserWithEmailAndPassword(cleanEmail, password).await()
            val user = authResult.user
                ?: return Result.failure(IllegalStateException("खाता बनाने में समस्या आई। पुनः प्रयास करें।"))
            Result.success(user)
        } catch (e: CancellationException) {
            throw e
        } catch (e: FirebaseAuthWeakPasswordException) {
            Result.failure(IllegalStateException("पासवर्ड कमजोर है। कम से कम 6 अक्षरों का पासवर्ड चुनें।"))
        } catch (e: FirebaseAuthUserCollisionException) {
            Result.failure(IllegalStateException("यह ईमेल आईडी पहले से पंजीकृत है। कृपया साइन इन करें।"))
        } catch (e: FirebaseAuthInvalidCredentialsException) {
            Result.failure(IllegalStateException("कृपया मान्य ईमेल पता दर्ज करें।"))
        } catch (e: Exception) {
            Log.e("GoogleAuthManager", "Email Sign-Up failed", e)
            Result.failure(
                IllegalStateException(
                    e.localizedMessage ?: "खाता बनाने में त्रुटि हुई। कृपया पुनः प्रयास करें।"
                )
            )
        }
    }

    suspend fun signOut(onBeforeSignOut: suspend () -> Unit = {}) {
        withContext(NonCancellable) {
            try {
                onBeforeSignOut()
            } catch (e: Exception) {
                Log.w("GoogleAuthManager", "Pre-signout cleanup warning: ${e.message}")
            }
            try {
                credentialManager.clearCredentialState(ClearCredentialStateRequest())
            } catch (e: Exception) {
                Log.w("GoogleAuthManager", "Credential state clear warning: ${e.message}")
            }
            auth.signOut()
        }
    }
}
