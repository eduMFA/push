import type { FeedbackFormProps } from "@/components/feedback-form.types";
import { SETTINGS_LINKS } from "@/constants/settings";
import { MAX_SEGMENTED_FONT_SCALE, Spacing } from "@/constants/theme";
import { useAccessibility } from "@/hooks/use-accessibility";
import { useFeedbackForm } from "@/hooks/use-feedback-form";
import { useTheme } from "@/hooks/use-theme";
import { openWebLink } from "@/utils/open-links";
import {
  Button,
  Form,
  Host,
  HStack,
  Picker,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  buttonStyle,
  controlSize,
  font,
  foregroundStyle,
  frame,
  keyboardType,
  lineLimit,
  listRowBackground,
  listRowInsets,
  pickerStyle,
  scrollDismissesKeyboard,
  tag,
  textContentType,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useLingui } from "@lingui/react/macro";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { StyleSheet, useWindowDimensions } from "react-native";

export function FeedbackForm({
  onClose,
  showCloseButton = false,
}: FeedbackFormProps) {
  const { t } = useLingui();
  const form = useFeedbackForm();
  const { fontScale } = useWindowDimensions();
  const theme = useTheme();
  const { reduceTransparency } = useAccessibility();
  const buttonModifiers = [
    buttonStyle(
      isLiquidGlassAvailable() && !reduceTransparency
        ? "glassProminent"
        : "borderedProminent",
    ),
    tint(theme.branding),
    controlSize(fontScale > MAX_SEGMENTED_FONT_SCALE ? "regular" : "large"),
  ];
  const errorModifiers = [foregroundStyle(theme.errorBar)];

  return (
    <Host style={styles.host} useViewportSizeMeasurement>
      <Form modifiers={[scrollDismissesKeyboard("interactively")]}>
        {form.submitted ? (
          <Section>
            <VStack alignment="leading" spacing={Spacing.md}>
              <Text modifiers={[font({ textStyle: "title", weight: "bold" })]}>
                {t`Thank you for your feedback`}
              </Text>
              <Text>{t`Your feedback was submitted successfully.`}</Text>
              <Button modifiers={buttonModifiers} onPress={onClose}>
                <Text
                  modifiers={[foregroundStyle(theme.textOnBranding)]}
                >{t`Done`}</Text>
              </Button>
            </VStack>
          </Section>
        ) : (
          <>
            <Section
              header={
                showCloseButton ? (
                  <VStack alignment="leading" spacing={Spacing.xs}>
                    <HStack>
                      <Text
                        modifiers={[
                          font({ textStyle: "title", weight: "bold" }),
                          foregroundStyle({
                            type: "hierarchical",
                            style: "primary",
                          }),
                        ]}
                      >
                        {t`Send feedback`}
                      </Text>
                      <Spacer />
                      <Button
                        label={t`Close`}
                        onPress={onClose}
                        systemImage="xmark"
                      />
                    </HStack>
                  </VStack>
                ) : (
                  <Text>{t`Feedback details`}</Text>
                )
              }
            >
              <Picker
                label={t`Feedback type`}
                modifiers={[
                  pickerStyle(
                    fontScale > MAX_SEGMENTED_FONT_SCALE
                      ? "inline"
                      : "segmented",
                  ),
                ]}
                onSelectionChange={form.setFeedbackType}
                selection={form.feedbackType}
              >
                {form.feedbackTypes.map((option) => (
                  <Text key={option.value} modifiers={[tag(option.value)]}>
                    {option.label}
                  </Text>
                ))}
              </Picker>
              <TextField
                axis="vertical"
                maxLength={2000}
                onTextChange={form.changeMessage}
                placeholder={t`What would you like us to know?`}
                modifiers={[
                  accessibilityLabel(t`What would you like us to know?`),
                  lineLimit(5, { reservesSpace: true }),
                ]}
              />
              {form.messageError ? (
                <Text modifiers={errorModifiers}>{form.messageError}</Text>
              ) : null}
              {form.submissionError ? (
                <Text modifiers={errorModifiers}>{form.submissionError}</Text>
              ) : null}
              <Toggle
                isOn={form.includeLogs}
                onIsOnChange={form.setIncludeLogs}
              >
                <Text>{t`Include logs`}</Text>
                <Text>{t`Logs provide more context and help us find the cause of the issue.`}</Text>
              </Toggle>
            </Section>

            <Section
              header={<Text>{t`Contact (optional)`}</Text>}
              footer={
                <Text>
                  {t`Name and email are optional. They allow us to contact you with follow-up questions about your feedback.`}
                </Text>
              }
            >
              <TextField
                onTextChange={form.setName}
                placeholder={t`Name (optional)`}
                modifiers={[
                  accessibilityLabel(t`Name (optional)`),
                  textContentType("name"),
                ]}
              />
              <TextField
                onFocusChange={(focused) => {
                  if (!focused) form.validateCurrentEmail();
                }}
                onTextChange={form.changeEmail}
                placeholder={t`Email (optional)`}
                modifiers={[
                  accessibilityLabel(t`Email (optional)`),
                  keyboardType("email-address"),
                  textContentType("emailAddress"),
                ]}
              />
              {form.emailError ? (
                <Text modifiers={errorModifiers}>{form.emailError}</Text>
              ) : null}
            </Section>
            <VStack
              alignment="leading"
              spacing={Spacing.sm}
              modifiers={[
                listRowBackground("clear"),
                listRowInsets({
                  bottom: Spacing.xl * 2,
                  leading: Spacing.lg,
                  top: Spacing.sm,
                  trailing: Spacing.lg,
                }),
              ]}
            >
              <Text
                modifiers={[
                  font({ textStyle: "footnote" }),
                  foregroundStyle({
                    type: "hierarchical",
                    style: "secondary",
                  }),
                ]}
              >
                {t`By sending feedback, you agree to the processing of your data under our privacy policy.`}
              </Text>
              <Button
                onPress={() => openWebLink(SETTINGS_LINKS.privacy)}
                modifiers={[buttonStyle("borderless")]}
              >
                <Text modifiers={[font({ textStyle: "footnote" })]}>
                  {t`Privacy policy`}
                </Text>
              </Button>
              <Button modifiers={buttonModifiers} onPress={form.submit}>
                <HStack modifiers={[frame({ maxWidth: 1000 })]}>
                  <Spacer />
                  <Text
                    modifiers={[foregroundStyle(theme.textOnBranding)]}
                  >{t`Submit feedback`}</Text>
                  <Spacer />
                </HStack>
              </Button>
            </VStack>
          </>
        )}
      </Form>
    </Host>
  );
}

const styles = StyleSheet.create({
  host: {
    flex: 1,
  },
});
