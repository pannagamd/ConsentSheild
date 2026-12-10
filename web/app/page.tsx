import { Button, Card } from "@/components";

export default function HomePage() {
  return (
    <Card padding="lg">
      <h1>ConsentShield</h1>
      <p style={{ marginTop: "var(--space-3)", marginBottom: "var(--space-5)" }}>
        Everyone else detects AI. We protect people from it, and we prove they
        said no.
      </p>
      <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
        <Button href="/protect">Protect a photo</Button>
        <Button href="/verify" variant="secondary">
          Verify an image
        </Button>
      </div>
    </Card>
  );
}
