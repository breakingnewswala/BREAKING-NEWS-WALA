package com.breakingnewswala.ui.screens

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.PrivacyTip
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.breakingnewswala.ui.theme.BrandBlue
import com.breakingnewswala.ui.theme.BrandEmerald
import com.breakingnewswala.ui.theme.BrandRed
import com.breakingnewswala.ui.theme.BrandYellow
import com.breakingnewswala.ui.theme.HeaderUtilityBg

enum class PolicyHubTab(val key: String, val labelHi: String, val icon: ImageVector) {
    CONTACT("contact", "संपर्क करें", Icons.Default.Call),
    ABOUT("about", "हमारे बारे में", Icons.Default.Info),
    EDITORIAL("editorial", "संपादकीय नीति", Icons.Default.Shield),
    PRIVACY("privacy", "गोपनीयता नीति", Icons.Default.PrivacyTip),
    TERMS("terms", "नियम व शर्तें", Icons.Default.Gavel);

    companion object {
        fun fromKey(raw: String): PolicyHubTab =
            entries.firstOrNull { it.key.equals(raw, ignoreCase = true) } ?: CONTACT
    }
}

private object OfficialContactInfo {
    const val PUBLISHER_NAME = "ब्रेकिंग न्यूज़ वाला (BREAKING NEWS WALA)"
    const val ASSOCIATE_PUBLICATION = "खबरीदास की कलम (साप्ताहिक समाचार)"
    const val WEBSITE_URL = "https://breakingnewswala.com"
    const val CONTACT_PAGE_URL = "https://breakingnewswala.com/contact"
    const val PRIVACY_PAGE_URL = "https://breakingnewswala.com/privacy"
    const val EDITORIAL_EMAIL = "editor@breakingnewswala.com"
    const val GRIEVANCE_EMAIL = "grievance@breakingnewswala.com"
    const val PRIVACY_EMAIL = "privacy@breakingnewswala.com"
    const val ADS_EMAIL = "ads@breakingnewswala.com"
    const val PRIMARY_PHONE = "+91 96698-02408"
    const val PRIMARY_PHONE_DIAL = "+919669802408"
    const val LANDLINE_PHONE = "0755-4141402"
    const val LANDLINE_PHONE_DIAL = "+917554141402"
    const val HQ_ADDRESS = "1st Floor, Infront Of RKMP Railway Station, F-7, Dynasty Apartment, E-2, Arera Colony, Bhopal, Madhya Pradesh 462016, India"
    const val GRIEVANCE_OFFICER = "अधिवक्ता राजेश सक्सेना (Adv. Rajesh Saxena)"
}

private fun openExternalUri(context: Context, uriString: String, fallbackMessage: String) {
    try {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (_: Exception) {
        Toast.makeText(context, fallbackMessage, Toast.LENGTH_SHORT).show()
    }
}

private fun dialPhone(context: Context, phone: String) {
    try {
        val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (_: Exception) {
        Toast.makeText(context, "फोन डायलर उपलब्ध नहीं है। नंबर: $phone", Toast.LENGTH_SHORT).show()
    }
}

private fun sendEmail(context: Context, email: String, subject: String) {
    try {
        val intent = Intent(Intent.ACTION_SENDTO).apply {
            data = Uri.parse("mailto:$email?subject=${Uri.encode(subject)}")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    } catch (_: Exception) {
        Toast.makeText(context, "ईमेल ऐप उपलब्ध नहीं है। ईमेल: $email", Toast.LENGTH_SHORT).show()
    }
}

@Composable
fun ContactAndPolicyScreen(
    initialSection: String = "contact",
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    var activeTab by remember(initialSection) { mutableStateOf(PolicyHubTab.fromKey(initialSection)) }

    Scaffold(
        modifier = modifier
            .fillMaxSize()
            .testTag("contact_policy_screen"),
        topBar = {
            Surface(
                shadowElevation = 4.dp,
                color = MaterialTheme.colorScheme.surface
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(HeaderUtilityBg)
                            .windowInsetsPadding(WindowInsets.statusBars)
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(
                            onClick = onBack,
                            modifier = Modifier
                                .size(48.dp)
                                .testTag("policy_back_button")
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "वापस जाएं"
                            )
                        }
                        Spacer(modifier = Modifier.width(4.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = activeTab.labelHi,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = OfficialContactInfo.PUBLISHER_NAME,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth().height(3.dp)) {
                        Box(modifier = Modifier.weight(1f).height(3.dp).background(BrandRed))
                        Box(modifier = Modifier.weight(1f).height(3.dp).background(BrandYellow))
                        Box(modifier = Modifier.weight(1f).height(3.dp).background(BrandBlue))
                    }

                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(PolicyHubTab.entries, key = { it.key }) { tab ->
                            val selected = activeTab == tab
                            FilterChip(
                                selected = selected,
                                onClick = { activeTab = tab },
                                leadingIcon = {
                                    Icon(
                                        imageVector = tab.icon,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                },
                                label = {
                                    Text(
                                        text = tab.labelHi,
                                        style = MaterialTheme.typography.labelLarge
                                    )
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = BrandRed,
                                    selectedLabelColor = Color.White,
                                    selectedLeadingIconColor = Color.White
                                ),
                                modifier = Modifier.testTag("policy_tab_${tab.key}")
                            )
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .navigationBarsPadding(),
            contentPadding = PaddingValues(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            when (activeTab) {
                PolicyHubTab.CONTACT -> {
                    item(key = "contact_header") {
                        Card(
                            modifier = Modifier.widthIn(max = 680.dp).fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = HeaderUtilityBg)
                        ) {
                            Column(modifier = Modifier.padding(18.dp)) {
                                Text(
                                    text = "संपर्क करें (Contact Us)",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = Color.White,
                                    fontWeight = FontWeight.Bold
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "${OfficialContactInfo.PUBLISHER_NAME}\nसंबद्ध साप्ताहिक प्रकाशन: ${OfficialContactInfo.ASSOCIATE_PUBLICATION}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Color.White.copy(alpha = 0.85f)
                                )
                                Spacer(modifier = Modifier.height(10.dp))
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Default.Schedule,
                                        contentDescription = null,
                                        tint = BrandYellow,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "24×7 न्यूज़ डेस्क व पाठक सहायता (भोपाल मुख्यालय)",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = BrandYellow
                                    )
                                }
                            }
                        }
                    }

                    item(key = "contact_phones_emails") {
                        Card(
                            modifier = Modifier.widthIn(max = 680.dp).fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Text(
                                    text = "आधिकारिक ईमेल एवं दूरभाष संपर्क",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold
                                )

                                ContactActionRow(
                                    icon = Icons.Default.Call,
                                    tint = BrandBlue,
                                    title = "मोबाइल हेल्पलाइन (न्यूज़ डेस्क)",
                                    value = OfficialContactInfo.PRIMARY_PHONE,
                                    onClick = { dialPhone(context, OfficialContactInfo.PRIMARY_PHONE_DIAL) }
                                )
                                HorizontalDivider()
                                ContactActionRow(
                                    icon = Icons.Default.Call,
                                    tint = BrandBlue,
                                    title = "कार्यालय लैंडलाइन (भोपाल)",
                                    value = OfficialContactInfo.LANDLINE_PHONE,
                                    onClick = { dialPhone(context, OfficialContactInfo.LANDLINE_PHONE_DIAL) }
                                )
                                HorizontalDivider()
                                ContactActionRow(
                                    icon = Icons.Default.Email,
                                    tint = BrandRed,
                                    title = "संपादकीय डेस्क (Editorial Email)",
                                    value = OfficialContactInfo.EDITORIAL_EMAIL,
                                    onClick = {
                                        sendEmail(context, OfficialContactInfo.EDITORIAL_EMAIL, "BREAKING NEWS WALA App Inquiry")
                                    }
                                )
                                HorizontalDivider()
                                ContactActionRow(
                                    icon = Icons.Default.Shield,
                                    tint = BrandEmerald,
                                    title = "शिकायत निवारण अधिकारी (Grievance)",
                                    value = OfficialContactInfo.GRIEVANCE_EMAIL,
                                    onClick = {
                                        sendEmail(context, OfficialContactInfo.GRIEVANCE_EMAIL, "Grievance / Fact Correction")
                                    }
                                )
                                HorizontalDivider()
                                ContactActionRow(
                                    icon = Icons.Default.Email,
                                    tint = BrandRed,
                                    title = "विज्ञापन व व्यावसायिक संपर्क (Ads)",
                                    value = OfficialContactInfo.ADS_EMAIL,
                                    onClick = {
                                        sendEmail(context, OfficialContactInfo.ADS_EMAIL, "Advertising Inquiry")
                                    }
                                )
                                HorizontalDivider()
                                ContactActionRow(
                                    icon = Icons.Default.PrivacyTip,
                                    tint = BrandBlue,
                                    title = "गोपनीयता एवं डेटा सुरक्षा (Privacy)",
                                    value = OfficialContactInfo.PRIVACY_EMAIL,
                                    onClick = {
                                        sendEmail(context, OfficialContactInfo.PRIVACY_EMAIL, "Privacy / Data Request")
                                    }
                                )
                            }
                        }
                    }

                    item(key = "contact_address_card") {
                        Card(
                            modifier = Modifier.widthIn(max = 680.dp).fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Default.LocationOn,
                                        contentDescription = null,
                                        tint = BrandRed,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = "मुख्य संपादकीय कार्यालय का पता",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                Text(
                                    text = OfficialContactInfo.HQ_ADDRESS,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = "शिकायत निवारण अधिकारी (IT Rules 2021): ${OfficialContactInfo.GRIEVANCE_OFFICER}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Button(
                                        onClick = {
                                            openExternalUri(
                                                context,
                                                OfficialContactInfo.CONTACT_PAGE_URL,
                                                "वेबसाइट: ${OfficialContactInfo.CONTACT_PAGE_URL}"
                                            )
                                        },
                                        colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.Language, contentDescription = null, modifier = Modifier.size(18.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text("वेबसाइट संपर्क पेज")
                                    }
                                    OutlinedButton(
                                        onClick = { dialPhone(context, OfficialContactInfo.PRIMARY_PHONE_DIAL) },
                                        shape = RoundedCornerShape(12.dp),
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.Call, contentDescription = null, modifier = Modifier.size(18.dp))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text("कॉल करें")
                                    }
                                }
                            }
                        }
                    }
                }

                PolicyHubTab.ABOUT -> {
                    item(key = "about_body") {
                        PolicySectionCard(
                            title = "हमारे बारे में (About Us)",
                            paragraphs = listOf(
                                "${OfficialContactInfo.PUBLISHER_NAME} मध्य प्रदेश एवं राष्ट्रीय स्तर का एक स्वतंत्र, तथ्य-जांचित डिजिटल समाचार मंच है।",
                                "हमारा ध्येय वाक्य 'निष्पक्ष, निर्भीक, सटीक' है। हम भोपाल मुख्यालय सहित प्रदेश के 55 जिलों और 10 संभागों से स्थानीय व राष्ट्रीय खबरें नियमित रूप से प्रकाशित करते हैं।",
                                "हमारा संबद्ध साप्ताहिक प्रिंट एवं डिजिटल संस्करण '${OfficialContactInfo.ASSOCIATE_PUBLICATION}' है।",
                                "वेबसाइट: ${OfficialContactInfo.WEBSITE_URL}\nईमेल: ${OfficialContactInfo.EDITORIAL_EMAIL}\nहेल्पलाइन: ${OfficialContactInfo.PRIMARY_PHONE} / ${OfficialContactInfo.LANDLINE_PHONE}"
                            )
                        )
                    }
                }

                PolicyHubTab.EDITORIAL -> {
                    item(key = "editorial_body") {
                        PolicySectionCard(
                            title = "संपादकीय नीति व मूल स्रोत पारदर्शिता",
                            paragraphs = listOf(
                                "प्रत्येक समाचार लेख के साथ उसके लेखक/ब्यूरो, प्रकाशक (ब्रेकिंग न्यूज़ वाला), और प्रकाशन दिनांक व समय को स्पष्ट रूप से प्रदर्शित किया जाता है।",
                                "किसी भी खबर को प्रकाशित करने से पूर्व 10-बिंदु तथ्य सत्यापन (मूल स्रोत प्रमाणीकरण, दोहरे स्रोत का नियम, जियो-टैगिंग, संवेदनशील मामलों में नाम गोपनीयता, व डेस्क संपादक का अंतिम अनुमोदन) अनिवार्य है।",
                                "यदि किसी पाठक को किसी समाचार में तथ्यात्मक त्रुटि दिखाई देती है, तो वह ${OfficialContactInfo.GRIEVANCE_EMAIL} या ${OfficialContactInfo.PRIMARY_PHONE} पर सूचित कर सकता है। 24 घंटे के भीतर शुद्धिपत्र (Correction Note) सहित सुधार किया जाता है।"
                            )
                        )
                    }
                }

                PolicyHubTab.PRIVACY -> {
                    item(key = "privacy_body") {
                        PolicySectionCard(
                            title = "गोपनीयता नीति (Privacy Policy — DPDPA 2023)",
                            paragraphs = listOf(
                                "हम पाठकों के व्यक्तिगत डेटा की गोपनीयता का पूर्ण सम्मान करते हैं और कभी भी पाठक डेटा का वाणिज्यिक विक्रय नहीं करते।",
                                "हम केवल स्वैच्छिक खाता जानकारी (नाम, ईमेल, पसंदीदा ज़िला), बुकमार्क्स, और ऐप सुरक्षा लॉग प्रोसेस करते हैं। सभी डेटा ट्रांज़िट के दौरान HTTPS/TLS एन्क्रिप्टेड रहता है।",
                                "डेटा सुधार, डाउनलोड या खाता विलोपन (Account Deletion) के लिए आप ${OfficialContactInfo.PRIVACY_EMAIL} पर ईमेल कर सकते हैं या पूरी नीति वेबसाइट पर देख सकते हैं।"
                            ),
                            ctaLabel = "पूरी गोपनीयता नीति वेबसाइट पर पढ़ें",
                            onCtaClick = {
                                openExternalUri(
                                    context,
                                    OfficialContactInfo.PRIVACY_PAGE_URL,
                                    OfficialContactInfo.PRIVACY_PAGE_URL
                                )
                            }
                        )
                    }
                }

                PolicyHubTab.TERMS -> {
                    item(key = "terms_body") {
                        PolicySectionCard(
                            title = "नियम एवं शर्तें (Terms of Service)",
                            paragraphs = listOf(
                                "ब्रेकिंग न्यूज़ वाला ऐप एवं वेबसाइट पर प्रकाशित समस्त मूल समाचार, ई-पेपर व ग्राफ़िक्स इसके प्रकाशक की बौद्धिक संपदा हैं।",
                                "पाठक टिप्पणियों एवं संवाददाता रिपोर्ट्स में भारतीय कानून (IT Act 2000 एवं IT Rules 2021) का पालन अनिवार्य है। मानहानिकारक, भ्रामक या घृणास्पद सामग्री प्रतिबंधित है।",
                                "अधिकृत शिकायत अधिकारी: ${OfficialContactInfo.GRIEVANCE_OFFICER} (${OfficialContactInfo.GRIEVANCE_EMAIL})। न्यायिक क्षेत्राधिकार: भोपाल, मध्य प्रदेश।"
                            )
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ContactActionRow(
    icon: ImageVector,
    tint: Color,
    title: String,
    value: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Surface(
            color = tint.copy(alpha = 0.12f),
            shape = RoundedCornerShape(10.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = tint,
                modifier = Modifier.padding(8.dp).size(20.dp)
            )
        }
        Spacer(modifier = Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                text = value,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )
        }
        Icon(
            imageVector = Icons.Default.CheckCircle,
            contentDescription = null,
            tint = BrandEmerald.copy(alpha = 0.6f),
            modifier = Modifier.size(16.dp)
        )
    }
}

@Composable
private fun PolicySectionCard(
    title: String,
    paragraphs: List<String>,
    ctaLabel: String? = null,
    onCtaClick: (() -> Unit)? = null
) {
    Card(
        modifier = Modifier.widthIn(max = 680.dp).fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )
            HorizontalDivider()
            paragraphs.forEach { para ->
                Text(
                    text = para,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            if (ctaLabel != null && onCtaClick != null) {
                Spacer(modifier = Modifier.height(4.dp))
                OutlinedButton(
                    onClick = onCtaClick,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.Language, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(ctaLabel)
                }
            }
        }
    }
}
