"use server";

import { draftMode } from "next/headers";
import { z } from "zod";

export async function disableDraftMode() {
  "use server";
  await Promise.allSettled([
    (await draftMode()).disable(),
    // Simulate a delay to show the loading state
    new Promise((resolve) => setTimeout(resolve, 1000)),
  ]);
}

export async function newsletterAction(
  prev_state: string,
  formData: FormData,
): Promise<string> {
  const { data, success } = z
    .object({
      email: z.string().email(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!success) return "error";
  const { email } = data;

  // Previous Klaviyo version, kept for reference:
  // try {
  //   const url = "https://a.klaviyo.com/api/profile-import";

  //   const options = {
  //     method: "POST",
  //     headers: {
  //       accept: "application/vnd.api+json",
  //       revision: "2025-01-15",
  //       "content-type": "application/vnd.api+json",
  //       Authorization: `Klaviyo-API-Key ${process.env.KLAVIYO_PRIVATE_API_KEY}`,
  //     },
  //     body: JSON.stringify({
  //       data: {
  //         type: "profile",
  //         attributes: {
  //           email,
  //         },
  //       },
  //     }),
  //   };

  //   const res = await fetch(url, options);

  //   if (!res.ok) throw new Error("klaviyo req failed");

  // Footer newsletter -> Omnisend (17 Dec). Adds or updates the contact
  // as subscribed to email, tagged so the source shows in Omnisend.
  // Needs OMNISEND_API_KEY (Omnisend > Store settings > API keys, with
  // Contacts access) in .env.local and Vercel.
  try {
    // Omnisend API version 2026-03-15 (replaces v3/v5 and their X-API-KEY header).
    const res = await fetch("https://api.omnisend.com/api/contacts", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        Authorization: `Omnisend-API-Key ${process.env.OMNISEND_API_KEY ?? ""}`,
        "Omnisend-Version": "2026-03-15",
      },
      body: JSON.stringify({
        identifiers: [
          {
            type: "email",
            id: email,
            channels: {
              email: {
                status: "subscribed",
                statusDate: new Date().toISOString(),
              },
            },
          },
        ],
        tags: ["website-newsletter"],
      }),
    });

    if (!res.ok) throw new Error(`omnisend req failed: ${res.status}`);

    return "success";
  } catch (error) {
    console.log(error);
    return "error";
  }
}
