"use client";

import NextImage, { type ImageProps } from "next/image";
import { useState } from "react";
import { cx } from "../utils/cx";

/**
 * next/image with a soft loading state: Sanity's blurred LQIP sits
 * underneath, and the real image fades in over it once it has loaded.
 * (next/image's own placeholder="blur" paints the blur on the img itself,
 * so it would fade out along with the image.)
 *
 * `fill` images use their parent as the frame (it must be positioned,
 * which every fill parent already is). Fixed-size images get their own
 * positioned wrapper. Styles: .fade-image* in styles/globals.css.
 */
export function FadeImage({
  lqip,
  className,
  onLoad,
  placeholder: _placeholder,
  blurDataURL: _blurDataURL,
  ...props
}: ImageProps & { lqip?: string | null }) {
  const [loaded, setLoaded] = useState(false);

  const content = (
    <>
      {lqip && (
        <span className="fade-image__lqip" aria-hidden="true">
          <span style={{ backgroundImage: `url(${lqip})` }} />
        </span>
      )}
      <NextImage
        {...props}
        className={cx("fade-image", className)}
        data-loaded={loaded}
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
      />
    </>
  );

  return props.fill ? content : <span className="fade-image__frame">{content}</span>;
}
