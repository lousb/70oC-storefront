"use client";

import NextImage, { type ImageProps } from "next/image";
import { useState } from "react";
import { cx } from "../utils/cx";
import { useGrowSizes } from "../utils/use-grow-sizes";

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
  // Fetches a bigger file if the image ends up drawn larger than its
  // `sizes` hint (window made bigger, or cover cropping), see
  // utils/use-grow-sizes.ts.
  const grow = useGrowSizes(
    props.sizes,
    (props.style as { objectFit?: string } | undefined)?.objectFit !== "contain",
  );

  const content = (
    <>
      {lqip && (
        <span className="fade-image__lqip" aria-hidden="true">
          <span style={{ backgroundImage: `url(${lqip})` }} />
        </span>
      )}
      <NextImage
        {...props}
        ref={grow.ref}
        sizes={grow.sizes}
        className={cx("fade-image", className)}
        data-loaded={loaded}
        onLoad={(e) => {
          setLoaded(true);
          grow.measure();
          onLoad?.(e);
        }}
      />
    </>
  );

  // The frame carries the image's ratio, so it is never wider than the
  // photo itself (Safari sized it off the width attribute in a
  // height-locked layout, and the blur showed beside the image).
  const w = Number(props.width);
  const h = Number(props.height);
  const frameStyle = w && h ? { aspectRatio: `${w} / ${h}` } : undefined;

  return props.fill ? (
    content
  ) : (
    <span className="fade-image__frame" style={frameStyle}>
      {content}
    </span>
  );
}
