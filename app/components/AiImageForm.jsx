// app/components/AIImageForm.tsx
import { useState } from "react";
import { Form } from "@remix-run/react";
import {
  Page,
  Card,
  ResourceList,
  TextField,
  Button,
  Modal,
  BlockStack,
  InlineStack,
  Thumbnail,
  Text,
  Spinner,
} from "@shopify/polaris";

export default function AIImageForm({ products, searchQuery, isSearching }) {
  const [selected, setSelected] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [searchValue, setSearchValue] = useState(searchQuery || "");
  const [previewResults, setPreviewResults] = useState(null);
  const [openPreview, setOpenPreview] = useState(false);
  const [selectedMapping, setSelectedMapping] = useState({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAttaching, setIsAttaching] = useState(false);

  const toggleSelect = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const handleGenerate = async () => {
    if (selected.length === 0) return alert("Select at least one product.");

    setIsGenerating(true);
    try {
      // Get the first selected product's image
      const selectedProduct = products.find(p => selected.includes(p.id));
      let imageToSend = null;
      
      // Use the first selected product's image
      if (selectedProduct?.images?.[0]?.src) {
        // Convert product image URL to base64
        const response = await fetch(selectedProduct.images[0].src);
        const blob = await response.blob();
        const reader = new FileReader();
        imageToSend = await new Promise((resolve) => {
          reader.onloadend = () => {
            const base64data = reader.result.split(',')[1];
            resolve(base64data);
          };
          reader.readAsDataURL(blob);
        });
      }

      const res = await fetch("/api/generate-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          base64Image: imageToSend,
          productIds: JSON.stringify(selected),
        }),
      });

      const data = await res.json();

      if (data.error) {
        alert(data.error);
      } else {
        setPreviewResults(data.results);
        setOpenPreview(true);
      }
    } catch (error) {
      alert("Failed to generate images: " + error.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAttachSelected = async () => {
    setIsAttaching(true);
    try {
      // Build attach payload: productId -> chosen candidate index
      const attachments = Object.entries(selectedMapping).map(
        ([productId, idx]) => ({
          productId,
          candidateIndex: idx,
          // find base64 from previewResults
        }),
      );

      // Compose payload with actual base64 strings
      const payload = {
        attachments: attachments.map((a) => {
          const productObj = previewResults.find(
            (r) => r.productId === a.productId,
          );
          return {
            productId: a.productId,
            base64: productObj.candidates[a.candidateIndex],
          };
        }),
      };

      const res = await fetch("/api/attach-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setOpenPreview(false);
        // show success toast / refresh products in UI
        window.location.reload();
      } else {
        alert("Attach failed: " + (data.error || "unknown"));
      }
    } finally {
      setIsAttaching(false);
    }
  };

  return (
    <Page>
      <Card sectioned>
        <BlockStack gap="500">
          <Form method="get">
            <TextField
              label="Search products"
              name="search"
              value={searchValue}
              onChange={setSearchValue}
              placeholder="Search for products..."
              autoComplete="off"
              connectedRight={
                <Button submit primary>
                  Search
                </Button>
              }
            />
          </Form>

          {isSearching ? (
            <div style={{ textAlign: "center", padding: "2rem" }}>
              <Spinner accessibilityLabel="Loading products" size="large" />
            </div>
          ) : (
            <ResourceList
              items={products}
            renderItem={(item) => {
              const { id, title, images } = item;
              return (
                <ResourceList.Item id={id} accessibilityLabel={title}>
                  <InlineStack align="space-between">
                    <InlineStack gap="300" align="center">
                      <Thumbnail
                        source={images[0]?.src || undefined}
                        alt={title}
                        size="small"
                      />
                      <div>
                        <h3>{title}</h3>
                        <Text variant="bodySm" as="p">
                          {id}
                        </Text>
                      </div>
                    </InlineStack>
                    <Button
                      onClick={() => toggleSelect(id)}
                      primary={selected.includes(id)}
                    >
                      {selected.includes(id) ? "Selected" : "Select"}
                    </Button>
                  </InlineStack>
                </ResourceList.Item>
              );
            }}
            />
          )}

          <TextField
            label="Image prompt (optional)"
            value={prompt}
            onChange={(v) => setPrompt(v)}
            multiline
            placeholder="E.g., Make product look like it's on a rustic wooden table... Leave empty to use default styling"
            helpText="Optional: Customize how the AI generates images. If left empty, standard product photography will be used."
          />

          <Button 
            onClick={handleGenerate} 
            primary 
            loading={isGenerating}
            disabled={selected.length === 0}
          >
            Generate Images for {selected.length} Product{selected.length !== 1 ? 's' : ''}
          </Button>
        </BlockStack>
      </Card>

      <Modal
        open={openPreview}
        onClose={() => setOpenPreview(false)}
        title="Preview Generated Images"
        primaryAction={{
          content: "Attach selected",
          onAction: handleAttachSelected,
          loading: isAttaching,
        }}
      >
        <Modal.Section>
          <BlockStack gap="500">
            {previewResults?.map((pr) => (
              <Card key={pr.productId} sectioned>
                <h4>Product {pr.productId}</h4>
                <InlineStack gap="300">
                  {pr.candidates.map((b64, idx) => (
                    <div key={idx} style={{ textAlign: "center" }}>
                      <img
                        src={`data:image/png;base64,${b64}`}
                        alt={`candidate-${idx}`}
                        style={{
                          maxWidth: 160,
                          maxHeight: 160,
                          cursor: "pointer",
                          border:
                            selectedMapping[pr.productId] === idx
                              ? "2px solid #0b6cff"
                              : "2px solid transparent",
                        }}
                        onClick={() =>
                          setSelectedMapping((m) => ({
                            ...m,
                            [pr.productId]: idx,
                          }))
                        }
                      />
                      <div>Variant {idx + 1}</div>
                    </div>
                  ))}
                </InlineStack>
              </Card>
            ))}
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
