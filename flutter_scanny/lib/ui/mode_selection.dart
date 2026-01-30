import 'package:flutter/material.dart';

// Simuler les styles de ton app si tu ne les as pas sous la main
class AppFonts {
  static const TextStyle h1 = TextStyle(fontSize: 28, fontWeight: FontWeight.bold, color: Colors.black);
  static const TextStyle h3 = TextStyle(fontSize: 20, fontWeight: FontWeight.w600);
  static const TextStyle body = TextStyle(fontSize: 14, color: Colors.grey);
}

class ModeSelection extends StatefulWidget {
  final Function(String) onNext;
  final VoidCallback onBack;

  const ModeSelection({super.key, required this.onNext, required this.onBack});

  @override
  State<ModeSelection> createState() => _ModeSelectionState();
}

class _ModeSelectionState extends State<ModeSelection> {
  // null, 'local', ou 'cloud'
  String? selectedMode;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB), // bg-gray-50
      body: SafeArea(
        child: Column(
          children: [
            // Zone défilable pour le contenu
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 12.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Bouton Retour
                    TextButton.icon(
                      onPressed: widget.onBack,
                      icon: const Icon(Icons.arrow_back, size: 20),
                      label: const Text("Retour", style: TextStyle(fontSize: 16)),
                      style: TextButton.styleFrom(
                        foregroundColor: Colors.blue,
                        padding: EdgeInsets.zero,
                        alignment: Alignment.centerLeft,
                      ),
                    ),
                    
                    const SizedBox(height: 24),
                    
                    // Titre et sous-titre
                    const Text("Choisissez votre mode", style: AppFonts.h1),
                    const SizedBox(height: 8),
                    Text(
                      "Vous pourrez changer à tout moment dans les réglages.",
                      style: AppFonts.body.copyWith(fontSize: 16, color: Colors.grey[600]),
                    ),

                    const SizedBox(height: 32),

                    // --- CARTE LOCAL (Mode Privé) ---
                    _buildModeCard(
                      id: 'local',
                      title: "Mode Privé",
                      tag: "Gratuit",
                      description: "100% Hors-ligne. Vos données ne quittent jamais ce téléphone.",
                      features: [
                        "Totalement privé et sécurisé",
                        "Fonctionne sans Internet",
                        "Modèle IA local optimisé",
                      ],
                      // Styles spécifiques Local
                      baseColor: Colors.white,
                      borderColor: Colors.green,
                      icon: Icons.security,
                      iconColor: Colors.green[700]!,
                      iconBgColor: Colors.green[50]!,
                      tagColor: Colors.green,
                      tagTextColor: Colors.white,
                      textColor: Colors.black,
                      checkColor: Colors.green,
                    ),

                    const SizedBox(height: 20),

                    // --- CARTE CLOUD (Mode Ultra-Intelligence) ---
                    _buildModeCard(
                      id: 'cloud',
                      title: "Mode Ultra-Intelligence",
                      tag: "Premium",
                      description: "Accès aux modèles GPT-4 & Gemini. Correction avancée et reformulation de style.",
                      features: [
                        "Modèles IA ultra-performants",
                        "Reformulation de style avancée",
                        "Correction contextuelle poussée",
                      ],
                      price: "30€",
                      // Styles spécifiques Cloud (Dégradé Bleu)
                      baseColor: Colors.blue, // Fallback
                      isGradient: true, // Active le dégradé
                      borderColor: Colors.blue[200]!,
                      icon: Icons.bolt,
                      iconColor: Colors.brown[800]!, // ~ yellow-900
                      iconBgColor: Colors.yellow[400]!,
                      tagColor: Colors.yellow[400]!,
                      tagTextColor: Colors.brown[900]!,
                      textColor: Colors.white,
                      checkColor: Colors.yellow[400]!,
                    ),
                    
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),

            // Sticky Footer Button
            Container(
              padding: const EdgeInsets.all(24),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: Color(0xFFE5E7EB))), // border-gray-200
              ),
              child: SizedBox(
                width: double.infinity,
                height: 56,
                child: ElevatedButton(
                  onPressed: selectedMode != null ? () => widget.onNext(selectedMode!) : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.blue,
                    disabledBackgroundColor: Colors.grey[300],
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    elevation: 0,
                  ),
                  child: Text(
                    "Confirmer mon choix",
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w600,
                      color: selectedMode != null ? Colors.white : Colors.grey[500],
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModeCard({
    required String id,
    required String title,
    required String tag,
    required String description,
    required List<String> features,
    String? price,
    required Color baseColor,
    required Color borderColor,
    required IconData icon,
    required Color iconColor,
    required Color iconBgColor,
    required Color tagColor,
    required Color tagTextColor,
    required Color textColor,
    required Color checkColor,
    bool isGradient = false,
  }) {
    final bool isSelected = selectedMode == id;

    return GestureDetector(
      onTap: () => setState(() => selectedMode = id),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeInOut,
        padding: const EdgeInsets.all(24),
        // Scale effect simulation via margin/transform or simply decoration changes
        decoration: BoxDecoration(
          color: baseColor,
          gradient: isGradient
              ? const LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [Color(0xFF3B82F6), Color(0xFF2563EB)], // blue-500 to blue-600
                )
              : null,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            // Logique de bordure du React : Local (Vert si select), Cloud (Bleu clair si select, sinon Bleu foncé)
            color: isSelected 
                ? (isGradient ? Colors.blue[200]! : borderColor) 
                : (isGradient ? Colors.blue[600]! : Colors.grey[200]!),
            width: 2,
          ),
          boxShadow: isSelected
              ? [BoxShadow(color: Colors.black.withOpacity(0.1), blurRadius: 20, offset: const Offset(0, 10))]
              : [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 4, offset: const Offset(0, 2))],
        ),
        // Pour simuler le scale-[1.02] du React, on peut utiliser un Transform.scale, 
        // mais ici on change subtilement l'ombre et la bordure pour l'effet.
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header: Icon + Selection Checkbox
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: iconBgColor,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon, color: iconColor, size: 32),
                ),
                if (isSelected)
                  Container(
                    width: 24,
                    height: 24,
                    decoration: BoxDecoration(
                      color: isGradient ? Colors.white : Colors.green,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      Icons.check,
                      size: 16,
                      color: isGradient ? Colors.blue : Colors.white,
                    ),
                  ),
              ],
            ),
            
            const SizedBox(height: 16),
            
            // Title
            Text(
              title,
              style: AppFonts.h3.copyWith(color: textColor),
            ),
            
            const SizedBox(height: 8),
            
            // Tag (Pill)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              decoration: BoxDecoration(
                color: tagColor,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                tag,
                style: TextStyle(color: tagTextColor, fontWeight: FontWeight.bold, fontSize: 12),
              ),
            ),
            
            const SizedBox(height: 16),
            
            // Description
            Text(
              description,
              style: TextStyle(
                color: isGradient ? textColor.withOpacity(0.95) : Colors.grey[600],
                fontSize: 14,
                height: 1.4,
              ),
            ),
            
            const SizedBox(height: 16),
            
            // Features List
            ...features.map((feature) => Padding(
              padding: const EdgeInsets.only(bottom: 8.0),
              child: Row(
                children: [
                  Icon(Icons.check, color: checkColor, size: 18),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      feature,
                      style: TextStyle(
                        color: isGradient ? textColor.withOpacity(0.9) : Colors.grey[600],
                        fontSize: 13,
                      ),
                    ),
                  ),
                ],
              ),
            )),

            // Pricing (Cloud only)
            if (price != null) ...[
              const SizedBox(height: 16),
              RichText(
                text: TextSpan(
                  children: [
                    TextSpan(
                      text: "à partir de ",
                      style: TextStyle(color: textColor.withOpacity(0.75), fontSize: 13),
                    ),
                    TextSpan(
                      text: price,
                      style: TextStyle(color: textColor, fontSize: 24, fontWeight: FontWeight.bold),
                    ),
                    TextSpan(
                      text: "/mois",
                      style: TextStyle(color: textColor.withOpacity(0.75), fontSize: 16),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}