import 'package:flutter/material.dart';

class KeyboardActivation extends StatelessWidget {
  final VoidCallback onNext;
  final VoidCallback onBack;

  const KeyboardActivation({
    super.key,
    required this.onNext,
    required this.onBack,
  });

  void _handleOpenSettings() {
    // Dans une vraie app : utiliser url_launcher pour ouvrir les réglages
    // launchUrl(Uri.parse('App-Prefs:root=General&path=Keyboard'));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Bouton Retour
                    GestureDetector(
                      onTap: onBack,
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text("← Retour", style: TextStyle(color: Color(0xFF3B82F6), fontSize: 16, fontWeight: FontWeight.w500)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),

                    const Text("Activation du Clavier", style: TextStyle(fontSize: 30, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 8),
                    const Text("Suivez ces étapes pour activer Auto-Correct Keyboard", style: TextStyle(color: Color(0xFF6B7280), fontSize: 16)),
                    const SizedBox(height: 32),

                    // Card des Étapes
                    Container(
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(24),
                        boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 20)],
                      ),
                      child: Column(
                        children: [
                          _buildStep(
                            number: 1,
                            title: "Ouvrez les Réglages",
                            content: Row(
                              children: [
                                const Icon(Icons.settings, size: 18, color: Color(0xFF4B5563)),
                                const Icon(Icons.chevron_right, size: 14, color: Color(0xFF9CA3AF)),
                                const Text(" Général ", style: TextStyle(color: Color(0xFF4B5563))),
                                const Icon(Icons.chevron_right, size: 14, color: Color(0xFF9CA3AF)),
                                const Text(" Clavier", style: TextStyle(color: Color(0xFF4B5563))),
                              ],
                            ),
                          ),
                          const _StepDivider(),
                          _buildStep(
                            number: 2,
                            title: "Sélectionnez \"Claviers\"",
                            content: const Text("Appuyez sur \"Claviers\" puis \"Ajouter un clavier...\"", style: TextStyle(color: Color(0xFF6B7280))),
                          ),
                          const _StepDivider(),
                          _buildStep(
                            number: 3,
                            title: "Activez \"Auto-Correct Keyboard\"",
                            content: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text("Recherchez et sélectionnez Auto-Correct Keyboard dans la liste", style: TextStyle(color: Color(0xFF6B7280))),
                                const SizedBox(height: 12),
                                // Alerte Rouge "Important"
                                Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFFEF2F2),
                                    border: Border.all(color: const Color(0xFFFECACA)),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.all(4),
                                        decoration: const BoxDecoration(color: Color(0xFFEF4444), shape: BoxShape.circle),
                                        child: const Text("!", style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold)),
                                      ),
                                      const SizedBox(width: 10),
                                      const Expanded(
                                        child: Text.rich(
                                          TextSpan(
                                            style: TextStyle(fontSize: 13, color: Color(0xFF991B1B)),
                                            children: [
                                              TextSpan(text: "Important : ", style: TextStyle(fontWeight: FontWeight.bold)),
                                              TextSpan(text: "Cochez \"Autoriser l'accès complet\" pour permettre la correction"),
                                            ],
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),

                    // Pourquoi l'accès complet (Alerte Bleue)
                    Container(
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: const Color(0xFFEFF6FF),
                        border: Border.all(color: const Color(0xFFDBEAFE)),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: const Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(Icons.info_outline, color: Color(0xFF2563EB), size: 24),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text("Pourquoi l'accès complet ?", style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF1E40AF))),
                                SizedBox(height: 4),
                                Text(
                                  "Pour permettre à l'IA de lire votre texte et de le corriger instantanément. Vos données restent privées.",
                                  style: TextStyle(fontSize: 13, color: Color(0xFF1E40AF)),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 32),

                    // Bouton Ouvrir Réglages
                    SizedBox(
                      width: double.infinity,
                      height: 64,
                      child: ElevatedButton.icon(
                        onPressed: _handleOpenSettings,
                        icon: const Icon(Icons.settings, color: Colors.white),
                        label: const Text("OUVRIR LES RÉGLAGES", style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold, letterSpacing: 1.1)),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF3B82F6),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                          elevation: 0,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            // Footer Fixe
            Container(
              padding: const EdgeInsets.all(24),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: Color(0xFFE5E7EB))),
              ),
              child: OutlinedButton(
                onPressed: onNext,
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 56),
                  side: const BorderSide(color: Color(0xFFE5E7EB), width: 2),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                child: const Text("J'ai activé le clavier, continuer →", style: TextStyle(color: Color(0xFF374151), fontSize: 16, fontWeight: FontWeight.w600)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStep({required int number, required String title, required Widget content}) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 44,
          height: 44,
          decoration: const BoxDecoration(color: Color(0xFF3B82F6), shape: BoxShape.circle),
          child: Center(child: Text("$number", style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold))),
        ),
        const SizedBox(width: 20),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFF1F2937))),
              const SizedBox(height: 6),
              content,
            ],
          ),
        ),
      ],
    );
  }
}

class _StepDivider extends StatelessWidget {
  const _StepDivider();
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 24),
      child: Divider(color: Colors.grey.withOpacity(0.1), thickness: 1, indent: 64),
    );
  }
}