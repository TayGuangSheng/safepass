import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
  View,
} from "react-native";
import { postJson } from "./src/api";

type WalletResponse = {
  address: string;
  seed: string;
  balance: string;
  xrpl: string;
};

const DEFAULT_BACKEND = "http://localhost:4000";

export default function App() {
  const [backendUrl, setBackendUrl] = useState(DEFAULT_BACKEND);
  const [walletSeed, setWalletSeed] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [issuerSeed, setIssuerSeed] = useState("");
  const [issuerAddress, setIssuerAddress] = useState("");
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("10");
  const [refugeeId, setRefugeeId] = useState("family-4-aminah");
  const [offerSequence, setOfferSequence] = useState("");
  const [escrowOwner, setEscrowOwner] = useState("");
  const [finishAfterSeconds, setFinishAfterSeconds] = useState("3600");
  const [result, setResult] = useState("");

  const show = (data: unknown) => setResult(JSON.stringify(data, null, 2));

  const run = async (fn: () => Promise<unknown>) => {
    try {
      const data = await fn();
      show(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      show({ error: message });
    }
  };

  const handleCreateWallet = () =>
    run(async () => {
      const data = await postJson<WalletResponse>(`${backendUrl}/wallets`, {});
      setWalletSeed(data.seed);
      setWalletAddress(data.address);
      setDestination(data.address);
      setEscrowOwner(data.address);
      return data;
    });

  const handleCreateIssuer = () =>
    run(async () => {
      const data = await postJson<WalletResponse>(`${backendUrl}/wallets`, {});
      setIssuerSeed(data.seed);
      setIssuerAddress(data.address);
      return data;
    });

  const handleTrustline = () =>
    run(() =>
      postJson(`${backendUrl}/wallets/trustline`, {
        seed: walletSeed,
        issuer: issuerAddress,
        currency: "RLUSD",
        limit: "100000",
      })
    );

  const handleIssueRlusd = () =>
    run(() =>
      postJson(`${backendUrl}/rlusd/issue`, {
        issuerSeed,
        destination: destination || walletAddress,
        amount,
        currency: "RLUSD",
      })
    );

  const handleSendRlusd = () =>
    run(() =>
      postJson(`${backendUrl}/payments`, {
        seed: walletSeed,
        destination: destination || walletAddress,
        amount,
        currency: "RLUSD",
        issuer: issuerAddress,
      })
    );

  const handleCreateEscrow = () =>
    run(() =>
      postJson(`${backendUrl}/escrow/create`, {
        seed: walletSeed,
        destination: destination || walletAddress,
        amountXrp: amount,
        finishAfterSeconds: Number(finishAfterSeconds),
      })
    );

  const handleFinishEscrow = () =>
    run(() =>
      postJson(`${backendUrl}/escrow/finish`, {
        seed: walletSeed,
        owner: escrowOwner,
        offerSequence: Number(offerSequence),
      })
    );

  const handleIssueIdentity = () =>
    run(() =>
      postJson(`${backendUrl}/identity/issue`, {
        subjectSeed: walletSeed,
        refugeeId,
        credential: {
          type: "RefugeeFamily",
          size: 4,
          note: "demo-credential",
        },
      })
    );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>SafePass+ XRPL Demo</Text>

      <View style={styles.section}>
        <Text style={styles.label}>Backend URL</Text>
        <TextInput
          value={backendUrl}
          onChangeText={setBackendUrl}
          style={styles.input}
          autoCapitalize="none"
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Wallets</Text>
        <Pressable style={styles.button} onPress={handleCreateWallet}>
          <Text style={styles.buttonText}>Create Recipient Wallet</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={handleCreateIssuer}>
          <Text style={styles.buttonText}>Create Issuer Wallet</Text>
        </Pressable>
        <Text style={styles.hint}>Recipient: {walletAddress || "-"}</Text>
        <Text style={styles.hint}>Issuer: {issuerAddress || "-"}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>RLUSD Flow</Text>
        <Text style={styles.label}>Amount</Text>
        <TextInput value={amount} onChangeText={setAmount} style={styles.input} />
        <Text style={styles.label}>Destination</Text>
        <TextInput
          value={destination}
          onChangeText={setDestination}
          style={styles.input}
          autoCapitalize="none"
        />
        <Pressable style={styles.button} onPress={handleTrustline}>
          <Text style={styles.buttonText}>Set Trustline</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={handleIssueRlusd}>
          <Text style={styles.buttonText}>Issue RLUSD</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={handleSendRlusd}>
          <Text style={styles.buttonText}>Send RLUSD</Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Escrow (XRP)</Text>
        <Text style={styles.label}>Finish After (seconds)</Text>
        <TextInput
          value={finishAfterSeconds}
          onChangeText={setFinishAfterSeconds}
          style={styles.input}
          keyboardType="numeric"
        />
        <Pressable style={styles.button} onPress={handleCreateEscrow}>
          <Text style={styles.buttonText}>Create Escrow</Text>
        </Pressable>
        <Text style={styles.label}>Escrow Owner (creator address)</Text>
        <TextInput
          value={escrowOwner}
          onChangeText={setEscrowOwner}
          style={styles.input}
          autoCapitalize="none"
        />
        <Text style={styles.label}>Offer Sequence</Text>
        <TextInput
          value={offerSequence}
          onChangeText={setOfferSequence}
          style={styles.input}
          keyboardType="numeric"
        />
        <Pressable style={styles.button} onPress={handleFinishEscrow}>
          <Text style={styles.buttonText}>Finish Escrow</Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Identity Metadata</Text>
        <Text style={styles.label}>Refugee ID</Text>
        <TextInput value={refugeeId} onChangeText={setRefugeeId} style={styles.input} />
        <Pressable style={styles.button} onPress={handleIssueIdentity}>
          <Text style={styles.buttonText}>Issue Identity</Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Result</Text>
        <Text style={styles.result}>{result || "No actions yet."}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: "#0f172a",
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    color: "#f8fafc",
    marginBottom: 16,
  },
  section: {
    backgroundColor: "#111827",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#f8fafc",
    marginBottom: 8,
  },
  label: {
    color: "#cbd5f5",
    marginBottom: 6,
  },
  hint: {
    color: "#94a3b8",
    marginTop: 6,
  },
  input: {
    backgroundColor: "#0b1120",
    borderColor: "#1f2937",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#f8fafc",
    marginBottom: 10,
  },
  button: {
    backgroundColor: "#f97316",
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 6,
  },
  buttonText: {
    color: "#0f172a",
    fontWeight: "600",
    textAlign: "center",
  },
  result: {
    color: "#e2e8f0",
    fontSize: 12,
  },
});
