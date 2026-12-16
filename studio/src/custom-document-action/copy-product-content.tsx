import { CopyIcon } from "@sanity/icons";
import { Box, Button, Card, Flex, Spinner, Stack, Text } from "@sanity/ui";
import { useEffect, useState } from "react";
import {
  type DocumentActionComponent,
  useClient,
  useDocumentOperation,
} from "sanity";

// "Duplicate content from…" on Product documents (final feedback, 16 Dec).
// Products themselves come from Shopify (Sanity Connect), so a plain
// Duplicate would make a Sanity product with no Shopify product behind it.
// Instead: create the product in Shopify, then on its Sanity document pick
// another product here and all of its Sanity content is copied in as a
// draft to tweak and publish. Shopify data (title, price, variants) is
// never touched.

// Every Sanity-only product field. Keep in step with
// schema-types/documents/product.tsx.
const COPY_FIELDS = [
  "productName",
  "category",
  "productCategory",
  "hoverImage",
  "anchorIcons",
  "anchorIcon",
  "hoverIcon",
  "relatedProducts",
  "description",
  "details",
  "ingredients",
  "howToUse",
  "shipping",
  "whereWeLive",
  "gallery",
];

type ProductOption = { _id: string; label: string | null };

export const copyProductContent: DocumentActionComponent = (props) => {
  const { id, type, onComplete } = props;
  const { patch } = useDocumentOperation(id, type);
  const client = useClient({ apiVersion: "2024-01-01" });
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ProductOption[] | null>(null);
  const [copying, setCopying] = useState<string | null>(null);
  const publishedId = id.replace(/^drafts\./, "");

  useEffect(() => {
    if (!open) return;
    setOptions(null);
    client
      .fetch<ProductOption[]>(
        `*[_type == "product" && !(_id in path("drafts.**")) && store.isDeleted != true && _id != $id]{
          _id, "label": coalesce(productName, store.title)
        } | order(label asc)`,
        { id: publishedId },
      )
      .then(setOptions)
      .catch(() => setOptions([]));
  }, [open, client, publishedId]);

  const copyFrom = async (sourceId: string) => {
    setCopying(sourceId);
    try {
      // Draft first if the source has unpublished edits, else published.
      const source = await client.fetch<Record<string, unknown> | null>(
        `coalesce(*[_id == "drafts." + $id][0], *[_id == $id][0]){${COPY_FIELDS.join(",")}}`,
        { id: sourceId },
      );
      if (!source) return;
      const set: Record<string, unknown> = {};
      for (const field of COPY_FIELDS) {
        const value = source[field];
        if (value === undefined || value === null) continue;
        if (field === "relatedProducts" && Array.isArray(value)) {
          // A product can't list itself as related.
          set[field] = value.filter(
            (ref: { _ref?: string }) => ref?._ref !== publishedId,
          );
          continue;
        }
        set[field] = value;
      }
      patch.execute([{ set }]);
      setOpen(false);
      onComplete();
    } finally {
      setCopying(null);
    }
  };

  return {
    label: "Duplicate content from…",
    icon: CopyIcon,
    onHandle: () => setOpen(true),
    dialog: open && {
      type: "dialog",
      header: "Copy content from another product",
      onClose: () => setOpen(false),
      content: (
        <Stack space={4}>
          <Text size={1} muted>
            Copies the gallery, names, categories, icons, details, ingredients,
            how to use, shipping and where we live from the product you pick.
            Anything already on this product is replaced. Nothing goes live
            until you publish.
          </Text>
          {options === null ? (
            <Flex justify="center" padding={4}>
              <Spinner muted />
            </Flex>
          ) : options.length === 0 ? (
            <Text size={1}>No other products found.</Text>
          ) : (
            <Stack space={2}>
              {options.map((option) => (
                <Card key={option._id} border radius={2}>
                  <Flex align="center" gap={3} padding={2}>
                    <Box flex={1}>
                      <Text size={1}>{option.label ?? "Untitled product"}</Text>
                    </Box>
                    <Button
                      mode="ghost"
                      text={copying === option._id ? "Copying…" : "Copy"}
                      disabled={!!copying}
                      onClick={() => copyFrom(option._id)}
                    />
                  </Flex>
                </Card>
              ))}
            </Stack>
          )}
        </Stack>
      ),
    },
  };
};
