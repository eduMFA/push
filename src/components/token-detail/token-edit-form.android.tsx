import {
  Host,
  OutlinedTextField,
  Text,
  useNativeState,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth } from "@expo/ui/jetpack-compose/modifiers";
import { useLingui } from "@lingui/react/macro";
import { StyleSheet } from "react-native";

export function TokenEditForm({
  label,
  onLabelChange,
}: {
  label: string;
  onLabelChange: (label: string) => void;
}) {
  const { t } = useLingui();
  const labelState = useNativeState(label);

  return (
    <Host matchContents={{ vertical: true }} style={styles.host}>
      <OutlinedTextField
        keyboardOptions={{
          autoCorrectEnabled: false,
          capitalization: "words",
          imeAction: "done",
          keyboardType: "text",
        }}
        modifiers={[fillMaxWidth()]}
        onValueChange={onLabelChange}
        singleLine
        value={labelState}
      >
        <OutlinedTextField.Label>
          <Text>{t`Label`}</Text>
        </OutlinedTextField.Label>
      </OutlinedTextField>
    </Host>
  );
}

const styles = StyleSheet.create({
  host: {
    minHeight: 64,
    width: "100%",
  },
});
