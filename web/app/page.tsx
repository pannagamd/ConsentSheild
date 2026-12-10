import { Button, Card, StatusBadge } from "@/components";
import styles from "./page.module.css";

export default function HomePage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-heading">
        <div className={styles.heroCopy}>
          <h1 id="hero-heading">
            Everyone else detects AI. We protect people from it, and we prove
            they said no.
          </h1>
          <p className={styles.lead}>
            Upload a photo to add an invisible adversarial perturbation before
            publishing it, then anchor the cloaked image&apos;s SHA-256 hash in
            a public smart-contract consent registry.
          </p>
          <div className={styles.actions}>
            <Button href="/protect">Protect a photo</Button>
            <Button href="/verify" variant="secondary">
              Verify an image
            </Button>
            <Button href="/demo" variant="ghost">
              Inspect model demo
            </Button>
          </div>
        </div>

        <Card padding="md" className={styles.specimen}>
          <div className={styles.specimenHeader}>
            <span className={styles.specimenTitle}>
              Cloak and consent record preview
            </span>
            <StatusBadge tone="verified">Example specimen</StatusBadge>
          </div>

          <div className={styles.specimenRows}>
            <div className={styles.meterBlock}>
              <div className={styles.meterLabelRow}>
                <span className={styles.meterRole}>Original (ResNet-18)</span>
                <span className={`${styles.meterValue} mono`}>
                  golden retriever 98%
                </span>
              </div>
              <div className={styles.meterTrack} aria-hidden="true">
                <div className={styles.meterFillOriginal} />
              </div>
            </div>

            <div className={styles.meterBlock}>
              <div className={styles.meterLabelRow}>
                <span className={styles.meterRole}>
                  Cloaked (FGSM, lossless PNG)
                </span>
                <span className={`${styles.meterValue} mono`}>
                  bath towel 42%
                </span>
              </div>
              <div className={styles.meterTrack} aria-hidden="true">
                <div className={styles.meterFillCloaked} />
              </div>
            </div>
          </div>

          <dl className={styles.recordTable}>
            <div className={styles.recordRow}>
              <dt>Image SHA-256</dt>
              <dd className="mono">0x8f3a91c4...7b20e91c</dd>
            </div>
            <div className={styles.recordRow}>
              <dt>Consent registry</dt>
              <dd>Do not train — recorded on-chain</dd>
            </div>
          </dl>
        </Card>
      </section>

      <section className={styles.section} aria-labelledby="how-it-works-heading">
        <div className={styles.sectionHeader}>
          <h2 id="how-it-works-heading">How ConsentShield works</h2>
          <p>
            Three discrete steps link pixel-level perturbation to an immutable
            public record without accounts or third-party databases.
          </p>
        </div>

        <div className={styles.stepsGrid}>
          <article className={styles.step}>
            <span className={`${styles.stepNumber} mono`}>01</span>
            <h3 className={styles.stepTitle}>Protect</h3>
            <p className={styles.stepBody}>
              The server applies an imperceptible Fast Gradient Sign Method
              perturbation against pretrained ResNet-18 and returns a lossless
              PNG that looks unchanged to people while flipping model readings.
            </p>
          </article>

          <article className={styles.step}>
            <span className={`${styles.stepNumber} mono`}>02</span>
            <h3 className={styles.stepTitle}>Prove</h3>
            <p className={styles.stepBody}>
              A SHA-256 digest of the cloaked PNG bytes is written to the
              ConsentRegistry smart contract along with the owner address and
              block timestamp, establishing tamper-proof prior objection.
            </p>
          </article>

          <article className={styles.step}>
            <span className={`${styles.stepNumber} mono`}>03</span>
            <h3 className={styles.stepTitle}>Verify</h3>
            <p className={styles.stepBody}>
              Anyone can drop an image into the public verifier to recompute its
              byte hash and read the owner and timestamp directly from the
              contract state.
            </p>
          </article>
        </div>
      </section>

      <section aria-labelledby="honest-limits-heading">
        <Card tone="subtle" padding="lg">
          <div className={styles.limitsGrid}>
            <h2 id="honest-limits-heading" className={styles.limitsTitle}>
              Honest scope and limits
            </h2>
            <ul className={styles.limitsList}>
              <li>
                <strong>Model specificity:</strong> The FGSM cloak is a proof
                of concept that is strongest against the known vision model
                class (ResNet-18) it was crafted on. It does not guarantee
                immunity against every unseen scraper architecture.
              </li>
              <li>
                <strong>Byte-exact hashing:</strong> Verification matches the
                exact SHA-256 bytes of the cloaked PNG. Re-encoding to JPEG,
                resizing, or stripping pixels changes the file hash.
              </li>
              <li>
                <strong>Registry role:</strong> On-chain registration proves who
                objected and when; compliance relies on dataset curators
                respecting consent lookups.
              </li>
            </ul>
          </div>
        </Card>
      </section>
    </div>
  );
}
