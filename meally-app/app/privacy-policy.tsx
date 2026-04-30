import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/use-app-theme';
import { Spacing, Typography, Radius } from '@/constants/theme';
import { ThemeColors } from '@/constants/themes';

const EFFECTIVE_DATE = 'April 28, 2026';
const CONTACT_EMAIL  = 'inquiries@proactaconsulting.com';

export default function PrivacyPolicyScreen() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      <Text style={styles.effectiveDate}>Effective date: {EFFECTIVE_DATE}</Text>

      <Text style={styles.intro}>
        Meally ("we", "us", or "our") is committed to protecting your privacy. This Privacy Policy
        explains what information we collect, how we use it, who we share it with, and what rights
        you have. Please read it carefully.
      </Text>

      <Section title="1. Who We Are" styles={styles}>
        <Body styles={styles}>
          Meally is a meal-planning application operated from Washington State, USA. If you have
          questions about this policy, you can reach us at {CONTACT_EMAIL}.
        </Body>
      </Section>

      <Section title="2. Information We Collect" styles={styles}>
        <SubHeading styles={styles}>Information you provide directly</SubHeading>
        <Bullet styles={styles} text="Name and email address (when you create an account)" />
        <Bullet styles={styles} text="Password (stored securely via AWS Cognito — we never see it in plain text)" />
        <Bullet styles={styles} text="Food preferences, dietary restrictions, and dislikes" />
        <Bullet styles={styles} text="Household size" />
        <Bullet styles={styles} text="Cooking skill level and average cook time preferences" />
        <Bullet styles={styles} text="Kitchen inventory items you add manually, via photo, or by scanning receipts" />
        <Bullet styles={styles} text="Shopping list items" />
        <Bullet styles={styles} text="Recipes you save, generate, or import" />
        <Bullet styles={styles} text="Meal plans you generate" />
        <Bullet styles={styles} text="Profile photo (optional)" />

        <SubHeading styles={styles}>Information collected automatically</SubHeading>
        <Bullet styles={styles} text="Basic usage data needed to operate the service (e.g. API request logs)" />
        <Body styles={styles}>
          We do not use tracking pixels, advertising SDKs, or cross-site analytics. We do not sell
          your data.
        </Body>
      </Section>

      <Section title="3. How We Use Your Information" styles={styles}>
        <Body styles={styles}>We use your information to:</Body>
        <Bullet styles={styles} text="Provide and improve the Meally service" />
        <Bullet styles={styles} text="Generate personalised meal plans and recipes using AI" />
        <Bullet styles={styles} text="Tailor suggestions to your dietary restrictions and preferences" />
        <Bullet styles={styles} text="Manage your account and subscription" />
        <Bullet styles={styles} text="Respond to support requests" />
        <Bullet styles={styles} text="Comply with legal obligations" />
      </Section>

      <Section title="4. AI-Powered Features" styles={styles}>
        <Body styles={styles}>
          Meally uses Claude, an AI service provided by Anthropic, PBC, to generate meal plans,
          recipes, and to scan and interpret kitchen inventory from photos and receipts.
        </Body>
        <Body styles={styles}>
          When you use these features, relevant portions of your data — such as your meal preferences,
          dietary restrictions, and kitchen inventory item names — are sent to Anthropic's API to
          generate a response. This data is processed in accordance with Anthropic's privacy policy
          and is not used to train their models under our commercial agreement.
        </Body>
        <Body styles={styles}>
          We recommend you do not include sensitive personal or medical information in any free-text
          fields within the app.
        </Body>
      </Section>

      <Section title="5. Data Storage and Security" styles={styles}>
        <Body styles={styles}>
          Your data is stored on Amazon Web Services (AWS) infrastructure located in the United
          States. This includes:
        </Body>
        <Bullet styles={styles} text="AWS DynamoDB — for your account data, preferences, recipes, meal plans, and inventory" />
        <Bullet styles={styles} text="AWS S3 — for profile photos (stored privately, accessible only via temporary signed URLs)" />
        <Bullet styles={styles} text="AWS Cognito — for secure authentication" />
        <Body styles={styles}>
          We use industry-standard security practices including encrypted connections (HTTPS),
          private cloud storage, and access controls. However, no system is completely secure, and
          we cannot guarantee absolute security.
        </Body>
      </Section>

      <Section title="6. Data Sharing" styles={styles}>
        <Body styles={styles}>
          We do not sell your personal information. We share data only in the following limited
          circumstances:
        </Body>
        <Bullet styles={styles} text="AWS — cloud infrastructure and authentication provider" />
        <Bullet styles={styles} text="Anthropic — AI processing for recipe and meal plan generation (see Section 4)" />
        <Bullet styles={styles} text="Legal requirements — if required by law, court order, or to protect the rights and safety of Meally or its users" />
      </Section>

      <Section title="7. Data Retention" styles={styles}>
        <Body styles={styles}>
          We retain your data for as long as your account is active. If you delete your account,
          we will delete your personal data within 30 days, except where we are required by law to
          retain it longer.
        </Body>
      </Section>

      <Section title="8. Your Rights" styles={styles}>
        <Body styles={styles}>
          As a user, you have the right to:
        </Body>
        <Bullet styles={styles} text="Access the personal data we hold about you" />
        <Bullet styles={styles} text="Correct inaccurate data" />
        <Bullet styles={styles} text="Request deletion of your data" />
        <Bullet styles={styles} text="Export your data in a portable format" />
        <Bullet styles={styles} text="Opt out of any future marketing communications" />
        <Body styles={styles}>
          To exercise any of these rights, contact us at {CONTACT_EMAIL}. We will respond within
          30 days.
        </Body>
      </Section>

      <Section title="9. Washington State Residents" styles={styles}>
        <Body styles={styles}>
          If you are a Washington State resident, you may have additional rights under the Washington
          My Health MY Data Act and Washington Privacy Act, including the right to know what
          personal data is collected, the right to delete your data, and the right to opt out of
          the sale of personal data (we do not sell personal data).
        </Body>
        <Body styles={styles}>
          To submit a privacy request, contact us at {CONTACT_EMAIL}.
        </Body>
      </Section>

      <Section title="10. Children's Privacy" styles={styles}>
        <Body styles={styles}>
          Meally is intended for users aged 18 and over. We do not knowingly collect personal
          information from anyone under 18. If you believe a minor has created an account, please
          contact us at {CONTACT_EMAIL} and we will delete it promptly.
        </Body>
      </Section>

      <Section title="11. Changes to This Policy" styles={styles}>
        <Body styles={styles}>
          We may update this Privacy Policy from time to time. We will notify you of significant
          changes by updating the effective date at the top of this page. Continued use of Meally
          after changes are posted constitutes your acceptance of the updated policy.
        </Body>
      </Section>

      <Section title="12. Contact Us" styles={styles}>
        <Body styles={styles}>
          If you have questions or concerns about this Privacy Policy, please contact us at:
        </Body>
        <Body styles={styles}>{CONTACT_EMAIL}</Body>
      </Section>

    </ScrollView>
  );
}

// ─── SUB-COMPONENTS ───────────────────────────────────────────────────────────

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
      color:         c.textSecondary,
      marginBottom:  Spacing.md,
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
