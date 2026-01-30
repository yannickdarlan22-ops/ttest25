import 'dart:async';
import 'package:flutter/material.dart';

// Modèles de données pour les listes
class AiModel {
  final String id;
  final String name;
  final String description; // ou speed/size pour local
  final dynamic meta; // taille en Mo ou autre

  AiModel(this.id, this.name, this.description, {this.meta});
}

class Dashboard extends StatefulWidget {
  final String language;
  final String mode; // 'local' ou 'cloud'

  const Dashboard({
    super.key,
    required this.language,
    required this.mode,
  });

  @override
  State<Dashboard> createState() => _DashboardState();
}

class _DashboardState extends State<Dashboard> {
  // État
  late bool isPremium;
  bool autoCorrect = true;
  String selectedLocalModel = 'medium';
  String selectedCloudModel = 'gpt4';
  String writingStyle = 'professional';
  bool showTestArea = false;

  // Simulation logique
  final TextEditingController _testController = TextEditingController();
  Timer? _debounceTimer;
  bool isProcessing = false;

  // Données
  final List<AiModel> localModels = [
    AiModel('small', 'Small', 'Rapide', meta: '15 Mo'),
    AiModel('medium', 'Medium', 'Équilibré', meta: '25 Mo'),
    AiModel('large', 'Large', 'Précis', meta: '50 Mo'),
  ];

  final List<AiModel> cloudModels = [
    AiModel('gpt4', 'GPT-4 Turbo', 'Le plus intelligent'),
    AiModel('gemini', 'Gemini Pro', 'Rapide et précis'),
    AiModel('claude', 'Claude 3', 'Créatif et naturel'),
  ];

  @override
  void initState() {
    super.initState();
    isPremium = widget.mode == 'cloud';
  }

  @override
  void dispose() {
    _debounceTimer?.cancel();
    _testController.dispose();
    super.dispose();
  }

  // Logique de simulation d'auto-correction
  void _onTextChanged(String text) {
    if (!autoCorrect || text.trim().isEmpty) return;

    if (_debounceTimer?.isActive ?? false) _debounceTimer!.cancel();

    setState(() => isProcessing = true);

    _debounceTimer = Timer(const Duration(seconds: 3), () {
      _applySimulation(text);
    });
  }

  void _applySimulation(String text) {
    Map<String, String> corrections = {
      'bonjour': 'Bonjour',
      'salut': 'Salut',
      'cest': "c'est",
      'jai': "j'ai",
      'tous': 'tous',
      'trés': 'très',
      'apres': 'après',
      'pres': 'près',
      'a': 'à',
      'ou': 'où',
      'ca': 'ça',
    };

    String corrected = text;
    corrections.forEach((wrong, correct) {
      final regex = RegExp(r'\b' + wrong + r'\b', caseSensitive: false);
      corrected = corrected.replaceAllMapped(regex, (match) => correct);
    });

    // Majuscule début de phrase
    corrected = corrected.replaceAllMapped(
        RegExp(r'(^\w|[.!?]\s+\w)'), (match) => match.group(0)!.toUpperCase());

    if (corrected != text) {
      _testController.value = TextEditingValue(
        text: corrected,
        selection: TextSelection.collapsed(offset: corrected.length),
      );
    }

    setState(() => isProcessing = false);
  }

  // --- ACTIONS ---

  void _handleUpgrade() {
    _showUpsellDialog();
  }

  void _handleSubscribe() {
    Navigator.pop(context); // Fermer le dialog précédent
    // Simulation d'achat
    setState(() => isPremium = true);
    _showPremiumSuccessDialog();
  }

  // --- UI BUILDER ---

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB), // gray-50
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildHeader(),
              const SizedBox(height: 32),
              _buildStatsRow(),
              const SizedBox(height: 24),
              _buildModelSection(),
              if (!isPremium) _buildUpsellBanner(),
              if (!isPremium) _buildLockedPremiumModels(),
              const SizedBox(height: 24),
              _buildSettingsSection(),
              const SizedBox(height: 40),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              "Auto-Correct Keyboard",
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: Colors.black87),
            ),
            const SizedBox(height: 4),
            Text(
              "Tableau de bord",
              style: TextStyle(fontSize: 16, color: Colors.grey[600]),
            ),
          ],
        ),
        GestureDetector(
          onTap: () {
            if (isPremium) {
              _showManageSubscriptionDialog();
            } else {
              _showUpsellDialog();
            }
          },
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              gradient: isPremium
                  ? const LinearGradient(colors: [Color(0xFFFACC15), Color(0xFFEAB308)]) // Yellow
                  : null,
              color: isPremium ? null : const Color(0xFFDCFCE7), // Green-100
              borderRadius: BorderRadius.circular(30),
            ),
            child: Row(
              children: [
                Icon(
                  isPremium ? Icons.workspace_premium : Icons.security,
                  size: 20,
                  color: isPremium ? const Color(0xFF713F12) : const Color(0xFF15803D),
                ),
                const SizedBox(width: 8),
                Text(
                  isPremium ? "Premium" : "Free",
                  style: TextStyle(
                    fontWeight: FontWeight.bold,
                    color: isPremium ? const Color(0xFF713F12) : const Color(0xFF15803D),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildStatsRow() {
    return Row(
      children: [
        _buildStatCard(
          "1,247",
          "Corrections",
          Icons.check_circle_outline,
          Colors.blue.shade600,
          Colors.blue.shade100,
        ),
        const SizedBox(width: 12),
        _buildStatCard(
          "42min",
          "Temps gagné",
          Icons.access_time,
          Colors.green.shade600,
          Colors.green.shade100,
        ),
        const SizedBox(width: 12),
        _buildStatCard(
          "98%",
          "Précision",
          Icons.trending_up,
          Colors.purple.shade600,
          Colors.purple.shade100,
        ),
      ],
    );
  }

  Widget _buildStatCard(String val, String label, IconData icon, Color iconColor, Color iconBg) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.05),
              blurRadius: 10,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: iconBg,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(icon, size: 20, color: iconColor),
            ),
            const SizedBox(height: 12),
            Text(
              val,
              style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: Colors.black87),
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(fontSize: 12, color: Colors.grey[500]),
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModelSection() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 4)],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text("Modèles Disponibles", style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          if (!isPremium) ...[
            // Local Models
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text("Modèle ${widget.language.toUpperCase()} chargé", style: TextStyle(color: Colors.grey[600], fontSize: 13)),
                Text("${localModels.firstWhere((m) => m.id == selectedLocalModel).meta}", style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold)),
              ],
            ),
            const SizedBox(height: 8),
            LinearProgressIndicator(value: 1.0, backgroundColor: Colors.grey[200], color: Colors.blue),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                border: Border.all(color: Colors.grey.shade300),
                borderRadius: BorderRadius.circular(8),
              ),
              child: DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  value: selectedLocalModel,
                  isExpanded: true,
                  items: localModels.map((m) {
                    return DropdownMenuItem(
                      value: m.id,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(m.name),
                          Text(m.description, style: TextStyle(fontSize: 12, color: Colors.grey[500])),
                        ],
                      ),
                    );
                  }).toList(),
                  onChanged: (v) => setState(() => selectedLocalModel = v!),
                ),
              ),
            ),
          ] else ...[
            // Cloud Models
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                border: Border.all(color: Colors.grey.shade300),
                borderRadius: BorderRadius.circular(8),
              ),
              child: DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  value: selectedCloudModel,
                  isExpanded: true,
                  items: cloudModels.map((m) {
                    return DropdownMenuItem(
                      value: m.id,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(m.name, style: const TextStyle(fontWeight: FontWeight.w500)),
                          Text(m.description, style: TextStyle(fontSize: 12, color: Colors.grey[500])),
                        ],
                      ),
                    );
                  }).toList(),
                  onChanged: (v) {
                    setState(() => selectedCloudModel = v!);
                    _showPrivacyWarningDialog();
                  },
                ),
              ),
            ),
          ]
        ],
      ),
    );
  }

  Widget _buildUpsellBanner() {
    return Container(
      margin: const EdgeInsets.only(top: 24),
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF3B82F6), Color(0xFF2563EB)], // Blue-500 to Blue-600
        ),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.blue.withOpacity(0.3),
            blurRadius: 15,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: const Color(0xFFFACC15),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.workspace_premium, color: Color(0xFF713F12)),
              ),
              const SizedBox(width: 16),
              const Expanded(
                child: Text(
                  "Passez au Premium",
                  style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Text(
            "Débloquez GPT-4, Gemini Pro et Claude 3 pour une correction ultra-précise.",
            style: TextStyle(color: Colors.white70, height: 1.5),
          ),
          const SizedBox(height: 20),
          _buildFeatureCheck("Reformulation de style avancée"),
          _buildFeatureCheck("Correction contextuelle poussée"),
          _buildFeatureCheck("Support prioritaire 24/7"),
          const SizedBox(height: 24),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _handleUpgrade,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFFACC15),
                foregroundColor: const Color(0xFF713F12),
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                elevation: 0,
              ),
              child: const Text("S'abonner - 30€/mois", style: TextStyle(fontWeight: FontWeight.bold)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFeatureCheck(String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          const Icon(Icons.check_circle, color: Colors.white, size: 18),
          const SizedBox(width: 8),
          Text(text, style: const TextStyle(color: Colors.white, fontSize: 14)),
        ],
      ),
    );
  }

  Widget _buildLockedPremiumModels() {
    return Container(
      margin: const EdgeInsets.only(top: 24),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.6),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              Text("Modèles Premium", style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.grey)),
              Icon(Icons.lock, color: Colors.grey),
            ],
          ),
          const SizedBox(height: 16),
          ...cloudModels.map((m) => GestureDetector(
            onTap: _handleUpgrade,
            child: Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                border: Border.all(color: Colors.grey.shade200),
                borderRadius: BorderRadius.circular(12),
                color: Colors.white,
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(m.name, style: const TextStyle(fontWeight: FontWeight.w500, color: Colors.grey)),
                      Text(m.description, style: TextStyle(fontSize: 12, color: Colors.grey[400])),
                    ],
                  ),
                  const Icon(Icons.lock_outline, size: 18, color: Colors.grey),
                ],
              ),
            ),
          )).toList(),
        ],
      ),
    );
  }

  Widget _buildSettingsSection() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 4)],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text("Fonctions", style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          
          // Switch Auto-correct
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text("Auto-correction automatique", style: TextStyle(fontWeight: FontWeight.w500)),
                    const SizedBox(height: 2),
                    Text("Corrige 3 secondes après la frappe", style: TextStyle(fontSize: 12, color: Colors.grey[500])),
                  ],
                ),
              ),
              Switch(
                value: autoCorrect,
                onChanged: (v) => setState(() => autoCorrect = v),
                activeColor: Colors.blue,
              ),
            ],
          ),
          
          const Divider(height: 32),
          
          // Writing Style
          const Text("Style d'écriture", style: TextStyle(fontWeight: FontWeight.w500)),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              border: Border.all(color: Colors.grey.shade300),
              borderRadius: BorderRadius.circular(8),
            ),
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                value: writingStyle,
                isExpanded: true,
                items: const [
                  DropdownMenuItem(value: 'professional', child: Text("Professionnel")),
                  DropdownMenuItem(value: 'friendly', child: Text("Amical")),
                  DropdownMenuItem(value: 'formal', child: Text("Soutenu")),
                ],
                onChanged: (v) => setState(() => writingStyle = v!),
              ),
            ),
          ),

          const Divider(height: 32),

          // Test Button
          OutlinedButton(
            onPressed: () => setState(() => showTestArea = !showTestArea),
            style: OutlinedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 12),
              side: BorderSide(color: Colors.grey.shade300),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text("Tester le clavier", style: TextStyle(color: Colors.black87)),
                Icon(
                  showTestArea ? Icons.keyboard_arrow_up : Icons.keyboard_arrow_down,
                  size: 20, color: Colors.grey
                ),
              ],
            ),
          ),

          // Test Area
          if (showTestArea) ...[
            const SizedBox(height: 16),
            Stack(
              children: [
                TextField(
                  controller: _testController,
                  maxLines: 4,
                  onChanged: _onTextChanged,
                  decoration: InputDecoration(
                    hintText: "Tapez pour tester... (essayez: cest, jai, trés)",
                    hintStyle: TextStyle(color: Colors.grey[400], fontSize: 14),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: BorderSide(color: Colors.grey.shade300)),
                    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(8), borderSide: const BorderSide(color: Colors.blue)),
                  ),
                ),
                if (isProcessing)
                  Positioned(
                    top: 8,
                    right: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.blue.shade50,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 12, height: 12,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.blue.shade700)
                          ),
                          const SizedBox(width: 6),
                          Text("Correction...", style: TextStyle(fontSize: 10, color: Colors.blue.shade700)),
                        ],
                      ),
                    ),
                  )
              ],
            ),
            if (_testController.text.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 8.0),
                child: Row(
                  children: [
                    Icon(Icons.timer, size: 14, color: Colors.grey[600]),
                    const SizedBox(width: 4),
                    Text("Correction dans 3 secondes...", style: TextStyle(fontSize: 12, color: Colors.grey[600])),
                  ],
                ),
              ),
          ],

          if (isPremium) ...[
             const Divider(height: 32),
             OutlinedButton(
               onPressed: _showManageSubscriptionDialog,
               style: OutlinedButton.styleFrom(
                 minimumSize: const Size(double.infinity, 48),
                 side: BorderSide(color: Colors.grey.shade300),
                 shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
               ),
               child: Row(
                 mainAxisAlignment: MainAxisAlignment.center,
                 children: const [
                   Text("Gérer mon abonnement", style: TextStyle(color: Colors.black87)),
                   SizedBox(width: 8),
                   Icon(Icons.open_in_new, size: 16, color: Colors.black87),
                 ],
               ),
             ),
          ]
        ],
      ),
    );
  }

  // --- DIALOGS ---

  void _showUpsellDialog() {
    showDialog(
      context: context,
      builder: (context) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(color: Colors.yellow.shade100, borderRadius: BorderRadius.circular(8)),
                    child: Icon(Icons.workspace_premium, color: Colors.yellow.shade900),
                  ),
                  const SizedBox(width: 12),
                  const Text("Passer au Premium", style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                ],
              ),
              const SizedBox(height: 24),
              RichText(
                text: TextSpan(
                  style: const TextStyle(color: Colors.black87),
                  children: [
                    const TextSpan(text: "30€", style: TextStyle(fontSize: 32, fontWeight: FontWeight.bold)),
                    TextSpan(text: "/mois", style: TextStyle(fontSize: 16, color: Colors.grey[600])),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              _buildDialogFeature(Icons.check_circle, "Accès à GPT-4, Gemini Pro & Claude 3"),
              _buildDialogFeature(Icons.check_circle, "Reformulation de style avancée"),
              _buildDialogFeature(Icons.check_circle, "Correction contextuelle intelligente"),
              const SizedBox(height: 24),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(context),
                      style: OutlinedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)),
                      child: const Text("Plus tard", style: TextStyle(color: Colors.grey)),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: _handleSubscribe,
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        backgroundColor: Colors.blue,
                      ),
                      child: const Text("S'abonner", style: TextStyle(color: Colors.white)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDialogFeature(IconData icon, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Icon(icon, color: Colors.green, size: 20),
          const SizedBox(width: 12),
          Expanded(child: Text(text, style: const TextStyle(fontSize: 14))),
        ],
      ),
    );
  }

  void _showPrivacyWarningDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: Colors.orange.shade100, borderRadius: BorderRadius.circular(8)),
              child: Icon(Icons.warning_amber_rounded, color: Colors.orange.shade800),
            ),
            const SizedBox(width: 12),
            const Text("Attention"),
          ],
        ),
        content: const Text(
          "En mode Premium, le texte est traité sur des serveurs sécurisés.\n\nNe partagez pas de mots de passe ou de données bancaires.",
          style: TextStyle(height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text("J'ai compris", style: TextStyle(color: Colors.grey)),
          ),
        ],
      ),
    );
  }

  void _showPremiumSuccessDialog() {
    showDialog(
      context: context,
      builder: (context) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 80, height: 80,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Colors.amber, Colors.orange]),
                  shape: BoxShape.circle,
                  boxShadow: [BoxShadow(color: Colors.amber.withOpacity(0.4), blurRadius: 20, offset: const Offset(0, 10))],
                ),
                child: const Icon(Icons.auto_awesome, color: Colors.white, size: 40),
              ),
              const SizedBox(height: 24),
              const Text("Félicitations ! 🎉", style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              const Text(
                "Vous êtes maintenant Premium.\nProfitez de GPT-4 et Gemini Pro.",
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.grey, height: 1.5),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => Navigator.pop(context),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.blue,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  child: const Text("C'est parti !", style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showManageSubscriptionDialog() {
    showDialog(
      context: context,
      builder: (context) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(color: Colors.blue.shade100, borderRadius: BorderRadius.circular(8)),
                    child: Icon(Icons.settings, color: Colors.blue.shade800),
                  ),
                  const SizedBox(width: 12),
                  const Text("Mon abonnement", style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                ],
              ),
              const SizedBox(height: 24),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(colors: [Color(0xFFFACC15), Color(0xFFEAB308)]),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.workspace_premium, color: Color(0xFF713F12)),
                    const SizedBox(width: 12),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        Text("Abonnement Premium", style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF713F12))),
                        Text("30€/mois • Actif", style: TextStyle(color: Color(0xFF713F12), fontSize: 13)),
                      ],
                    )
                  ],
                ),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: TextButton(
                  onPressed: () {
                    if (Navigator.canPop(context)) Navigator.pop(context);
                    setState(() => isPremium = false);
                    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text("Abonnement annulé")));
                  },
                  style: TextButton.styleFrom(foregroundColor: Colors.red),
                  child: const Text("Annuler l'abonnement"),
                ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => Navigator.pop(context),
                  child: const Text("Fermer"),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}