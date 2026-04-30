import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/use-app-theme';
import { Spacing, Typography } from '@/constants/theme';
import { ThemeColors } from '@/constants/themes';

const EFFECTIVE_DATE  = 'April 28, 2026';
const CONTACT_EMAIL   = 'inquiries@proactaconsulting.com';
const GOLD_PRICE_MO   = '$8.99';
const GOLD_PRICE_YR   = '$69.99';

export default function TermsScreen() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      <Text style={styles.effectiveDate}>Effective date: {EFFECTIVE_DATE}</Text>

      <Text style={styles.intro}>
        These Terms of Service ("Terms") govern your use of the Meally mobile application
        ("Meally", "the app", "the service"). By creating an account or using Meally, you agree
        to these Terms. If you do not agree, please do not use the app.
      </Text>

      <Section title="1. Eligibility" styles={styles}>
        <Body styles={styles}>
          You must be at least 18 years old to use Meally. By using Meally, you represent that
          you are 18 years of age or older, that the information you provide is accurate, and
          that you have the legal capacity to enter into these Terms.
        </Body>
      </Section>

      <Section title="2. Your Account" styles={styles}>
        <Body styles={styles}>
          You are responsible for maintaining the confidentiality of your account credentials and
          for all activity that occurs under your account. You agree to notify us immediately at
          {' '}{CONTACT_EMAIL} if you suspect any unauthorised use of your account.
        </Body>
        <Body styles={styles}>
          We reserve the right to suspend or terminate accounts that violate these Terms or that
          we believe are being used fraudulently.
        </Body>
      </Section>

      <Section title="3. Free and Gold Plans" styles={styles}>
        <SubHeading styles={styles}>Free plan</SubHeading>
        <Body styles={styles}>
          Meally offers a free tier that includes a limited set of features, including a 3-day
          meal plan. No payment is required for the free tier.
        </Body>

        <SubHeading styles={styles}>Meally Gold</SubHeading>
        <Body styles={styles}>
          Meally Gold is a paid subscription that unlocks the full feature set, including 7-day
          meal plans, AI recipe generation, full pantry tracking, barcode scanning, and receipt
          scanning.
        </Body>
        <Bullet styles={styles} text={`Monthly: ${GOLD_PRICE_MO} per month`} />
        <Bullet styles={styles} text={`Annual: ${GOLD_PRICE_YR} per year`} />
        <Body styles={styles}>
          Subscriptions renew automatically at the end of each billing period unless cancelled
          before the renewal date. You may cancel at any time through your account settings or
          by contacting us at {CONTACT_EMAIL}. Cancellation takes effect at the end of the
          current billing period — you will retain access until then.
        </Body>
        <Body styles={styles}>
          All fees are in US dollars and are non-refundable except as required by law or at our
          sole discretion.
        </Body>

        <SubHeading styles={styles}>Complimentary Gold access</SubHeading>
        <Body styles={styles}>
          We may, at our discretion, grant complimentary Gold access for a fixed period. Complimentary
          access is non-transferable and expires at the end of the stated period without converting
          to a paid subscription.
        </Body>
      </Section>

      <Section title="4. AI-Generated Content" styles={styles}>
        <Body styles={styles}>
          Meally uses artificial intelligence to generate meal plans, recipes, and to interpret
          kitchen inventory. AI-generated content is provided for informational and convenience
          purposes only.
        </Body>
        <Body styles={styles}>
          You acknowledge that:
        </Body>
        <Bullet styles={styles} text="AI-generated recipes may contain errors, including incorrect cooking times, temperatures, or ingredient quantities" />
        <Bullet styles={styles} text="You are responsible for verifying that any generated recipe is safe and appropriate for your dietary needs and health conditions" />
        <Bullet styles={styles} text="Meally does not provide medical or nutritional advice" />
        <Bullet styles={styles} text="Allergen information in AI-generated content may not be complete or accurate — always verify independently if you have serious food allergies" />
      </Section>

      <Section title="5. Your Content" styles={styles}>
        <Body styles={styles}>
          You retain ownership of any content you add to Meally, such as recipes you write manually
          or photos you upload. By uploading content, you grant us a limited licence to store and
          display it for the purpose of operating the service.
        </Body>
        <Body styles={styles}>
          You agree not to upload content that is unlawful, harmful, or infringes the intellectual
          property rights of others.
        </Body>
      </Section>

      <Section title="6. Acceptable Use" styles={styles}>
        <Body styles={styles}>You agree not to:</Body>
        <Bullet styles={styles} text="Use Meally for any unlawful purpose" />
        <Bullet styles={styles} text="Attempt to access another user's account or data" />
        <Bullet styles={styles} text="Reverse engineer, decompile, or attempt to extract the source code of the app" />
        <Bullet styles={styles} text="Use automated tools to scrape or extract data from the service" />
        <Bullet styles={styles} text="Interfere with or disrupt the integrity or performance of the service" />
      </Section>

      <Section title="7. Disclaimer of Warranties" styles={styles}>
        <Body styles={styles}>
          Meally is provided "as is" and "as available" without warranties of any kind, either
          express or implied. We do not warrant that the service will be uninterrupted, error-free,
          or that any defects will be corrected.
        </Body>
        <Body styles={styles}>
          To the fullest extent permitted by law, we disclaim all warranties, including implied
          warranties of merchantability, fitness for a particular purpose, and non-infringement.
        </Body>
      </Section>

      <Section title="8. Limitation of Liability" styles={styles}>
        <Body styles={styles}>
          To the fullest extent permitted by applicable law, Meally and its operators shall not
          be liable for any indirect, incidental, special, consequential, or punitive damages
          arising out of your use of, or inability to use, the service.
        </Body>
        <Body styles={styles}>
          Our total liability to you for any claim arising from these Terms or your use of the
          service shall not exceed the amount you paid us in the 12 months preceding the claim,
          or $10, whichever is greater.
        </Body>
      </Section>

      <Section title="9. Governing Law" styles={styles}>
        <Body styles={styles}>
          These Terms are governed by the laws of Washington State, USA, without regard to its
          conflict of law provisions. Any dispute arising under these Terms shall be resolved in
          the courts of Washington State, and you consent to personal jurisdiction in those courts.
        </Body>
      </Section>

      <Section title="10. Changes to These Terms" styles={styles}>
        <Body styles={styles}>
          We may update these Terms from time to time. We will notify you of material changes by
          updating the effective date at the top of this document. Continued use of Meally after
          updated Terms are posted constitutes your acceptance of the changes.
        </Body>
      </Section>

      <Section title="11. Termination" styles={styles}>
        <Body styles={styles}>
          You may stop using Meally at any time. We may suspend or terminate your access if you
          violate these Terms. Upon termination, your right to use the service ceases and we may
          delete your data in accordance with our Privacy Policy.
        </Body>
      </Section>

      <Section title="12. Contact Us" styles={styles}>
        <Body styles={styles}>
          If you have questions about these Terms, please contact us at:
        </Body>
        <Body styles={styles}>{CONTACT_EMAIL}</Body>
      </Section>

    </ScrollView>
  );
}

// ─── SUB-COMPONENTS ──────────────────────────────────────────────────────────

function Section({ title, children, styles }: {
  title: string; children: React.ReactNode;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function SubHeading({ children, styles }: {
  children: string; styles: ReturnType<typeof createStyles>;
}) {
  return <Text style={styles.subHeading}>{children}</Text>;
}

function Body({ children, styles }: {
  children: React.ReactNode; styles: ReturnType<typeof createStyles>;
}) {
  return <Text style={styles.body}>{children}</Text>;
}

function Bullet({ text, styles }: {
  text: string; styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────────────────

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    content:   { padding: Spacing.lg, paddingBottom: Spacing.xxl },

    effectiveDate: {
      ...Typography.caption,
      color:        c.textSecondary,
      marginBottom: Spacing.md,
    },
    intro: {
      ...Typography.body,
      color:        c.text,
      lineHeight:   24,
      marginBottom: Spacing.lg,
    },

    section: {
      marginBottom: Spacing.lg,
    },
    sectionTitle: {
      ...Typography.h3,
      color:        c.text,
      marginBottom: Spacing.sm,
    },
    subHeading: {
      ...Typography.bodyBold,
      color:        c.text,
      marginTop:    Spacing.sm,
      marginBottom: Spacing.xs,
    },
    body: {
      ...Typography.body,
      color:        c.text,
      lineHeight:   24,
      marginBottom: Spacing.sm,
    },
    bulletRow: {
      flexDirection: 'row',
      gap:           Spacing.sm,
      marginBottom:  Spacing.xs,
      paddingLeft:   Spacing.sm,
    },
    bulletDot:  { ...Typography.body, color: c.primary, lineHeight: 24 },
    bulletText: { ...Typography.body, color: c.text, lineHeight: 24, flex: 1 },
  });
}
