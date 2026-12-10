import Link from "next/link";
import styles from "./SiteFooter.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p>
          ConsentShield proof of concept — FGSM perturbation on ResNet-18 paired
          with SHA-256 on-chain consent records.
        </p>
        <div className={styles.links}>
          <Link href="/protect" className={styles.link}>
            Protect a photo
          </Link>
          <Link href="/verify" className={styles.link}>
            Verify an image
          </Link>
          <Link href="/demo" className={styles.link}>
            Model flip demo
          </Link>
        </div>
      </div>
    </footer>
  );
}
