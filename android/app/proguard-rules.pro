# ProGuard / R8 rules for BREAKING NEWS WALA (Play Console Release)

# Kotlinx Serialization
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.breakingnewswala.**$$serializer { *; }
-keepclassmembers class com.breakingnewswala.** {
    *** Companion;
}
-keepclasseswithmembers class com.breakingnewswala.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# Firebase & Google Play Services
-keepattributes Signature
-keepclassmembers class * {
    @com.google.firebase.firestore.PropertyName <fields>;
    @com.google.firebase.firestore.PropertyName <methods>;
}
-keepclassmembers class com.breakingnewswala.data.model.** { *; }

# Credential Manager / Google ID
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }

# Keep Crash / Stacktrace line numbers for Play Console Deobfuscation
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
