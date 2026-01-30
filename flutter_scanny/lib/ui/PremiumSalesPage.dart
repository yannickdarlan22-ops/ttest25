import 'package:flutter/material.dart';

class PremiumSalesPage extends StatelessWidget {
  final VoidCallback onStartTrial;
  final VoidCallback onBack;

  const PremiumSalesPage({
    super.key,
    required this.onStartTrial,
    required this.onBack,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB), // bg-gray-50
      body: SafeArea(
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
                    Text("← Retour", style: TextStyle(color: Color(0xFF2563EB), fontSize: 16, fontWeight: FontWeight.w500)),
                  ],
                ),
              ),
              const SizedBox(height: 32),

              // Hero Section
              Center(
                child: Column(
                  children: [
                    Container(
                      width: 80, height: 80,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [Color(0xFFFACC15), Color(0xFFF59E0B)],
                        ),
                        borderRadius: BorderRadius.circular(24),
                        boxShadow: [
                          BoxShadow(color: Colors.amber.withOpacity(0.3), blurRadius: 15, offset: const Offset(0, 5))
                        ],
                      ),
                      child: const Icon(Icons.bolt, size: 40, color: Color(0xFF451A03)),
                    ),
                    const SizedBox(height: 24),
                    const Text(
                      "Débloquez la puissance de l'IA",
                      style: TextStyle(fontSize: 32, fontWeight: FontWeight.bold, height: 1.1),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      "Transformez votre écriture avec les meilleurs modèles d'intelligence artificielle au monde",
                      style: TextStyle(color: Color(0xFF4B5563), fontSize: 18),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 32),

              // Social Proof
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.people, color: Color(0xFF2563EB), size: 20),
                  const SizedBox(width: 8),
                  RichText(
                    text: const TextSpan(
                      style: TextStyle(color: Color(0xFF4B5563), fontSize: 14),
                      children: [
                        TextSpan(text: "Approuvé par plus de "),
                        TextSpan(text: "10 000+ utilisateurs", style: TextStyle(fontWeight: FontWeight.bold, color: Colors.black)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 32),

              // Comparison Table
              const _ComparisonTable(),
              const SizedBox(height: 32),

              // Benefits Blue Card
              const _BlueBenefitsCard(),
              const SizedBox(height: 32),

              // Trial Offer Card
              _TrialOfferCard(onStartTrial: onStartTrial),
              const SizedBox(height: 32),

              // Testimonials
              const Row(
                children: [
                  Expanded(child: _TestimonialCard(text: '"La correction contextuelle est incroyable. Ça a transformé ma façon d\'écrire sur mobile !"', author: "Sophie M., Paris")),
                ],
              ),
              const SizedBox(height: 16),
              const Row(
                children: [
                  Expanded(child: _TestimonialCard(text: '"Je gagne un temps fou. L\'IA comprend exactement ce que je veux dire."', author: "Thomas L., Lyon")),
                ],
              ),
              const SizedBox(height: 32),

              // Mini FAQ
              const _MiniFAQ(),
            ],
          ),
        ),
      ),
    );
  }
}

// --- TABLEAU DE COMPARAISON ---
class _ComparisonTable extends StatelessWidget {
  const _ComparisonTable();

  @override
  Widget build(BuildContext context) {
    final List<Map<String, dynamic>> features = [
      {'f': 'Modèle IA', 'l': 'Local basique', 'p': 'GPT-4, Gemini & Claude', 'h': true},
      {'f': 'Correction', 'l': 'Basique', 'p': 'Avancée contextuelle', 'h': true},
      {'f': 'Styles', 'l': '3 styles', 'p': 'Illimités + Perso', 'h': true},
      {'f': 'Vitesse', 'l': 'Standard', 'p': 'Ultra-快速 (Cloud)', 'h': false},
      {'f': 'Support', 'l': '—', 'p': '24/7 priorité', 'h': false},
    ];

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 20)],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          // Header du tableau
          Container(
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(
              gradient: LinearGradient(colors: [Color(0xFF2563EB), Color(0xFF1D4ED8)]),
            ),
            child: const Row(
              children: [
                Expanded(flex: 3, child: SizedBox()),
                Expanded(flex: 2, child: Center(child: Text("Local", style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)))),
                Expanded(flex: 3, child: Center(child: Text("Premium", style: TextStyle(color: Colors.yellow, fontWeight: FontWeight.bold)))),
              ],
            ),
          ),
          // Lignes
          ...features.map((item) => Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: item['h'] ? const Color(0xFFEFF6FF) : Colors.white,
              border: const Border(bottom: BorderSide(color: Color(0xFFF3F4F6))),
            ),
            child: Row(
              children: [
                Expanded(flex: 3, child: Text(item['f'], style: TextStyle(fontWeight: item['h'] ? FontWeight.bold : FontWeight.normal))),
                Expanded(flex: 2, child: Center(child: Text(item['l'], textAlign: TextAlign.center, style: const TextStyle(fontSize: 12, color: Color(0xFF6B7280))))),
                Expanded(flex: 3, child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.check_circle, size: 14, color: Colors.green),
                    const SizedBox(width: 4),
                    Flexible(child: Text(item['p'], textAlign: TextAlign.center, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Color(0xFF1D4ED8)))),
                  ],
                )),
              ],
            ),
          )),
        ],
      ),
    );
  }
}

// --- CARTE BLEUE DES BÉNÉFICES ---
class _BlueBenefitsCard extends StatelessWidget {
  const _BlueBenefitsCard();
  @override
  Widget build(BuildContext context) {
    final benefits = [
      'Accès illimité aux meilleurs modèles IA',
      'Correction contextuelle ultra-précise',
      'Reformulation de style personnalisable',
      'Support prioritaire 24/7'
    ];

    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [Color(0xFF2563EB), Color(0xFF1D4ED8)]),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        children: [
          const Text("Ce que vous obtenez", style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold)),
          const SizedBox(height: 20),
          ...benefits.map((b) => Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Row(
              children: [
                const Icon(Icons.check_circle, color: Color(0xFFFACC15), size: 20),
                const SizedBox(width: 12),
                Expanded(child: Text(b, style: const TextStyle(color: Colors.white))),
              ],
            ),
          )),
        ],
      ),
    );
  }
}

// --- CARTE D'OFFRE D'ESSAI ---
class _TrialOfferCard extends StatelessWidget {
  final VoidCallback onStartTrial;
  const _TrialOfferCard({required this.onStartTrial});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 20)],
      ),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(color: const Color(0xFFDCFCE7), borderRadius: BorderRadius.circular(20)),
            child: const Text("🎉 Offre spéciale", style: TextStyle(color: Color(0xFF15803D), fontWeight: FontWeight.bold)),
          ),
          const SizedBox(height: 16),
          const Text("Essai gratuit de 7 jours", style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          const Text("Annulez à tout moment sans frais.", style: TextStyle(color: Color(0xFF6B7280))),
          const SizedBox(height: 24),
          SizedBox(
            width: double.infinity,
            height: 64,
            child: ElevatedButton(
              onPressed: onStartTrial,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF2563EB),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                elevation: 0,
              ),
              child: const Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text("Démarrer l'essai gratuit", style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                  SizedBox(width: 8),
                  Icon(Icons.arrow_forward, color: Colors.white),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text("Puis 30€/mois", style: TextStyle(color: Color(0xFF4B5563), fontSize: 14)),
        ],
      ),
    );
  }
}

// --- TÉMOIGNAGE ---
class _TestimonialCard extends StatelessWidget {
  final String text;
  final String author;
  const _TestimonialCard({required this.text, required this.author});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF3F4F6)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: List.generate(5, (i) => const Icon(Icons.star, color: Colors.amber, size: 16))),
          const SizedBox(height: 12),
          Text(text, style: const TextStyle(fontSize: 14, fontStyle: FontStyle.italic)),
          const SizedBox(height: 8),
          Text(author, style: const TextStyle(fontSize: 12, color: Color(0xFF6B7280))),
        ],
      ),
    );
  }
}

// --- MINI FAQ ---
class _MiniFAQ extends StatelessWidget {
  const _MiniFAQ();
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(color: const Color(0xFFF3F4F6), borderRadius: BorderRadius.circular(16)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text("Questions fréquentes", style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
          const SizedBox(height: 16),
          _faqItem("📱 Compatible ?", "Oui, iOS et Android."),
          _faqItem("🔒 Sécurité ?", "Chiffrement de bout en bout."),
          _faqItem("💳 Annulation ?", "En un clic dans vos réglages."),
        ],
      ),
    );
  }

  Widget _faqItem(String q, String a) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(q, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
          Text(a, style: const TextStyle(color: Color(0xFF4B5563), fontSize: 13)),
        ],
      ),
    );
  }
}