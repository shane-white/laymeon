import Image from "next/image";
import styles from "./landing.module.css";

/**
 * The product name in copy and alt text. The drawn logo spells it out in
 * public/marketing/title_logo.svg, so a new name needs a new logo file too.
 */
export const BRAND_NAME = "LayMeOn";

/**
 * Where the logo's four lines leave its sides, as shares of its height:
 * 15-unit lines centered at 37.5 to 82.5 of 120.
 */
export const LOGO_BAND = { top: 30 / 120, bottom: 90 / 120 };

/** The title logo: the name with the four lines stepping around it. */
export function Wordmark({ priority = false }: { priority?: boolean }) {
  return (
    <Image
      src="/marketing/title_logo.svg"
      alt={BRAND_NAME}
      width={626}
      height={120}
      priority={priority}
      className={styles.logo}
      data-nav-logo={priority ? "" : undefined}
    />
  );
}
