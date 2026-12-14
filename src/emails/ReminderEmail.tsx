import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface ReminderEmailProps {
  recipientName: string;
  itemTitle: string;
  dueLabel: string;
  appUrl: string;
}

export function ReminderEmail({
  recipientName,
  itemTitle,
  dueLabel,
  appUrl,
}: ReminderEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Reminder: {itemTitle}</Preview>
      <Body
        style={{
          backgroundColor: "#f4f4f5",
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          padding: "24px",
        }}
      >
        <Container
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "12px",
            border: "1px solid #e4e4e7",
            maxWidth: "480px",
            padding: "28px",
          }}
        >
          <Heading style={{ fontSize: "18px", margin: "0 0 8px" }}>
            IN NET Calendar Reminder
          </Heading>
          <Text style={{ color: "#52525b", fontSize: "14px" }}>
            Hi {recipientName}, here is your scheduled reminder:
          </Text>
          <Section
            style={{
              backgroundColor: "#eef2ff",
              borderRadius: "8px",
              padding: "14px 16px",
              margin: "16px 0",
            }}
          >
            <Text
              style={{
                color: "#1e1b4b",
                fontSize: "15px",
                fontWeight: 600,
                margin: "0 0 4px",
              }}
            >
              {itemTitle}
            </Text>
            <Text style={{ color: "#4338ca", fontSize: "13px", margin: 0 }}>
              {dueLabel}
            </Text>
          </Section>
          <Button
            href={`${appUrl}/today`}
            style={{
              backgroundColor: "#6366f1",
              color: "#ffffff",
              borderRadius: "8px",
              padding: "10px 16px",
              fontSize: "13px",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Open IN NET Calendar
          </Button>
          <Text
            style={{
              color: "#a1a1aa",
              fontSize: "11px",
              marginTop: "20px",
            }}
          >
            IN NET Calendar — powered by IN NET CREATIONS
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
