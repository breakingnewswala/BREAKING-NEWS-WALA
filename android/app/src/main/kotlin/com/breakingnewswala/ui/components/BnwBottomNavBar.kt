package com.breakingnewswala.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.breakingnewswala.ui.theme.BrandRed
import com.breakingnewswala.ui.theme.NavDockBackground
import com.breakingnewswala.ui.theme.NavDockBorder
import com.breakingnewswala.ui.theme.NavTabInactive

data class BnwBottomTabSpec(
    val route: Any,
    val labelRes: Int,
    val icon: ImageVector,
    val accentColor: Color,
    val testTag: String,
    val badgeCount: Int = 0
)

@Composable
fun BnwBottomNavBar(
    tabs: List<BnwBottomTabSpec>,
    selectedIndex: Int,
    onSelectTab: (BnwBottomTabSpec) -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.background)
            .windowInsetsPadding(WindowInsets.navigationBars)
            .testTag("bottom_navigation_bar")
    ) {
        // Soft top separation gradient above the bottom menu
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(6.dp)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.Black.copy(alpha = 0.12f)
                        )
                    )
                )
        )

        // Floating Elevated Dock with visible drop shadow underneath
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 10.dp, end = 10.dp, top = 2.dp, bottom = 10.dp)
        ) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .shadow(
                        elevation = 16.dp,
                        shape = RoundedCornerShape(22.dp),
                        ambientColor = Color.Black.copy(alpha = 0.45f),
                        spotColor = Color.Black.copy(alpha = 0.55f)
                    ),
                shape = RoundedCornerShape(22.dp),
                color = NavDockBackground,
                border = BorderStroke(1.dp, NavDockBorder),
                shadowElevation = 12.dp
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 6.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceEvenly
                ) {
                    tabs.forEachIndexed { index, tab ->
                        val isSelected = index == selectedIndex
                        val iconTint by animateColorAsState(
                            targetValue = if (isSelected) tab.accentColor else tab.accentColor.copy(alpha = 0.72f),
                            animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
                            label = "tab_icon_tint_$index"
                        )
                        val labelColor by animateColorAsState(
                            targetValue = if (isSelected) tab.accentColor else NavTabInactive,
                            animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
                            label = "tab_label_color_$index"
                        )
                        val pillColor by animateColorAsState(
                            targetValue = if (isSelected) tab.accentColor.copy(alpha = 0.18f) else Color.Transparent,
                            animationSpec = spring(stiffness = Spring.StiffnessMediumLow),
                            label = "tab_pill_color_$index"
                        )

                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 54.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(pillColor)
                                .clickable(
                                    interactionSource = remember { MutableInteractionSource() },
                                    indication = ripple(bounded = true, color = tab.accentColor),
                                    role = Role.Tab,
                                    onClick = { onSelectTab(tab) }
                                )
                                .padding(vertical = 4.dp, horizontal = 2.dp)
                                .testTag(tab.testTag),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center
                        ) {
                            // Top glowing accent bar on active tab
                            Box(
                                modifier = Modifier
                                    .width(if (isSelected) 24.dp else 0.dp)
                                    .height(3.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(if (isSelected) tab.accentColor else Color.Transparent)
                            )

                            Spacer(modifier = Modifier.height(3.dp))

                            BadgedBox(
                                badge = {
                                    if (tab.badgeCount > 0) {
                                        Badge(
                                            containerColor = BrandRed,
                                            contentColor = Color.White
                                        ) {
                                            Text(
                                                text = if (tab.badgeCount > 9) "9+" else tab.badgeCount.toString(),
                                                fontSize = 9.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }
                            ) {
                                Icon(
                                    imageVector = tab.icon,
                                    contentDescription = stringResource(tab.labelRes),
                                    tint = iconTint,
                                    modifier = Modifier.size(if (isSelected) 23.dp else 21.dp)
                                )
                            }

                            Spacer(modifier = Modifier.height(2.dp))

                            Text(
                                text = stringResource(tab.labelRes),
                                color = labelColor,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.SemiBold,
                                fontSize = 11.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }
    }
}
