import 'package:flutter/material.dart';
import 'dart:async';

class NativeCheckout extends StatefulWidget {
  final String email;
  final VoidCallback onComplete;
  final VoidCallback onBack;

  const NativeCheckout({
    super.key,
    required this.email,
    required this.onComplete,
    required this.onBack,
  });

  @override
  State<NativeCheckout> createState() => _NativeCheckoutState();
}

enum PaymentStep { choose, processing, success }

class _NativeCheckoutState extends State<NativeCheckout> with SingleTickerProviderStateMixin {
  PaymentStep _step = PaymentStep.choose;
  String? _selectedPlatform;
  late AnimationController _pulseController;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1000),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }

  void _handlePayment(String platform) {
    setState(() {
      _selectedPlatform = platform;
      _step = PaymentStep.processing;
    });

    Timer(const Duration(seconds: 2), () {
      if (mounted) setState(() => _step = PaymentStep.success);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB),
      body: SafeArea(
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 300),
          child: _buildCurrentStep(),
        ),
      ),
    );
  }

  Widget _buildCurrentStep() {
    switch (_step) {
      case PaymentStep.choose: return _buildChooseStep();
      case PaymentStep.processing: return _buildProcessingStep();
      case PaymentStep.success: return _buildSuccessStep();
    }
  }

  // --- ÉTAPE 1 : SELECTION (Fidèle au "return" final du React) ---
  Widget _buildChooseStep() {
    return Column(
      children: [
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 48),
            child: Column(
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: GestureDetector(
                    onTap: widget.onBack,
                    child: const Text("← Retour", style: TextStyle(color: Color(0xFF2563EB), fontSize: 16)),
                  ),
                ),
                const SizedBox(height: 32),
                const Center(
                  child: Column(
                    children: [
                      _IconBadge(icon: Icons.shield, color: Color(0xFF16A34A), bgColor: Color(0xFFDCFCE7)),
                      SizedBox(height: 16),
                      Text("Paiement sécurisé", style: TextStyle(fontSize: 30, fontWeight: FontWeight.bold)),
                      SizedBox(height: 8),
                      Text("Choisissez votre méthode de paiement", style: TextStyle(color: Color(0xFF4B5563))),
                    ],
                  ),
                ),
                const SizedBox(height: 32),
                _SubscriptionDetailsCard(email: widget.email),
                const SizedBox(height: 24),
                _PaymentButton(
                  onTap: () => _handlePayment('apple'),
                  color: Colors.black,
                  child: const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.apple, color: Colors.white, size: 24),
                      SizedBox(width: 12),
                      Text("Payer avec Apple Pay", style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w500)),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                _PaymentButton(
                  onTap: () => _handlePayment('google'),
                  color: Colors.white,
                  border: Border.all(color: const Color(0xFFD1D5DB), width: 2),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      // Remplace la ligne du logo Google par celle-ci :
Image.network('https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Google_%22G%22_logo.svg/1200px-Google_%22G%22_logo.svg.png', width: 20),
                      const SizedBox(width: 12),
                      const Text("Google Pay", style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500)),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                _SecurityInfoBox(),
              ],
            ),
          ),
        ),
        _FooterTerms(),
      ],
    );
  }

  // --- ÉTAPE 2 : PROCESSING (Mockup exact Apple/Google) ---
  Widget _buildProcessingStep() {
    final isApple = _selectedPlatform == 'apple';
    return Center(
      child: Container(
        margin: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.2), blurRadius: 40)],
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: isApple ? const Color(0xFF111827) : null,
                gradient: isApple ? null : const LinearGradient(colors: [Color(0xFF22C55E), Color(0xFF3B82F6)]),
              ),
              child: Column(
                children: [
                  Icon(isApple ? Icons.apple : Icons.play_arrow, color: Colors.white, size: 48),
                  Text(isApple ? "Pay" : "Google Play", style: const TextStyle(color: Colors.white,)),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(isApple ? "Paiement à" : "Confirmer l'abonnement", style: const TextStyle(color: Color(0xFF4B5563), fontSize: 14)),
                  Text(isApple ? "Scanny Premium" : "", style: isApple ? const TextStyle(fontSize: 18, fontWeight: FontWeight.bold) : const TextStyle(height: 0)),
                  const SizedBox(height: 20),
                  _PriceSummaryRow(),
                  const SizedBox(height: 24),
                  Center(
                    child: FadeTransition(
                      opacity: _pulseController,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                        decoration: BoxDecoration(
                          color: isApple ? const Color(0xFFF3F4F6) : const Color(0xFFDBEAFE),
                          borderRadius: BorderRadius.circular(30),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(isApple ? Icons.smartphone : Icons.credit_card, size: 20),
                            const SizedBox(width: 8),
                            Text(isApple ? "Double-cliquez pour payer" : "Traitement en cours...", 
                              style: TextStyle(color: isApple ? Colors.black : const Color(0xFF2563EB))),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Center(child: Text(isApple ? "Utilisez Face ID ou Touch ID" : "Renouvellement automatique via Google Play", 
                    style: const TextStyle(color: Color(0xFF6B7280), fontSize: 12))),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // --- ÉTAPE 3 : SUCCESS ---
  Widget _buildSuccessStep() {
    final date = DateTime.now().add(const Duration(days: 7));
    final formattedDate = "${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}";

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        children: [
          const SizedBox(height: 48),
          const _IconBadge(icon: Icons.check, color: Color(0xFF16A34A), bgColor: Color(0xFFDCFCE7), size: 96, iconSize: 56),
          const SizedBox(height: 24),
          const Text("Bienvenue dans Premium !", style: TextStyle(fontSize: 30, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          Text.rich(
            TextSpan(
              text: "Votre essai gratuit de 7 jours commence maintenant. Vous ne serez facturé que le ",
              children: [TextSpan(text: formattedDate, style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.black))],
            ),
            textAlign: TextAlign.center,
            style: const TextStyle(color: Color(0xFF4B5563), fontSize: 16),
          ),
          const SizedBox(height: 32),
          _SubscriptionDetailsCard(email: widget.email, isSuccess: true),
          const SizedBox(height: 32),
          const _BenefitItem(text: "Accès immédiat à tous les modèles IA"),
          const _BenefitItem(text: "Annulation possible à tout moment"),
          const _BenefitItem(text: "Rappel avant facturation"),
          const SizedBox(height: 32),
          _PaymentButton(
            onTap: widget.onComplete,
            color: const Color(0xFF2563EB),
            child: const Text("Lancer l'activation du clavier", style: TextStyle(color: Colors.white, fontSize: 18)),
          ),
        ],
      ),
    );
  }
}

// --- SOUS-COMPOSANTS POUR LA CLARTÉ ---

class _IconBadge extends StatelessWidget {
  final IconData icon;
  final Color color;
  final Color bgColor;
  final double size;
  final double iconSize;
  const _IconBadge({required this.icon, required this.color, required this.bgColor, this.size = 64, this.iconSize = 32});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size, height: size,
      decoration: BoxDecoration(color: bgColor, borderRadius: BorderRadius.circular(size * 0.3)),
      child: Icon(icon, color: color, size: iconSize),
    );
  }
}

class _SubscriptionDetailsCard extends StatelessWidget {
  final String email;
  final bool isSuccess;
  const _SubscriptionDetailsCard({required this.email, this.isSuccess = false});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20), boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 10)]),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(isSuccess ? "Récapitulatif de votre abonnement" : "Détails de l'abonnement", style: const TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          _RowItem(label: "Compte", value: email),
          _RowItem(label: "Formule", value: "Premium Ultra"),
          _RowItem(label: "Essai gratuit", value: "7 jours", valueColor: const Color(0xFF16A34A)),
          const Divider(height: 24),
          _RowItem(label: isSuccess ? "Après l'essai" : "Puis", value: "30€/mois", isBold: true),
        ],
      ),
    );
  }
}

class _RowItem extends StatelessWidget {
  final String label;
  final String value;
  final Color? valueColor;
  final bool isBold;
  const _RowItem({required this.label, required this.value, this.valueColor, this.isBold = false});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: Color(0xFF4B5563))),
          Text(value, style: TextStyle(fontWeight: isBold ? FontWeight.bold : FontWeight.w500, color: valueColor)),
        ],
      ),
    );
  }
}

class _PriceSummaryRow extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: const Color(0xFFF9FAFB), borderRadius: BorderRadius.circular(12)),
      child: const Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [Text("Essai gratuit (7 jours)"), Text("0,00€")],
          ),
          SizedBox(height: 4),
          Align(alignment: Alignment.centerLeft, child: Text("Puis 30€/mois", style: TextStyle(color: Colors.grey, fontSize: 12))),
        ],
      ),
    );
  }
}

class _BenefitItem extends StatelessWidget {
  final String text;
  const _BenefitItem({required this.text});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          const Icon(Icons.check_circle, color: Color(0xFF16A34A), size: 20),
          const SizedBox(width: 12),
          Text(text, style: const TextStyle(color: Color(0xFF4B5563))),
        ],
      ),
    );
  }
}

class _PaymentButton extends StatelessWidget {
  final VoidCallback onTap;
  final Color color;
  final Widget child;
  final BoxBorder? border;
  const _PaymentButton({required this.onTap, required this.color, required this.child, this.border});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 64,
        decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(16), border: border),
        child: Center(child: child),
      ),
    );
  }
}

class _SecurityInfoBox extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: const Color(0xFFF3F4F6), borderRadius: BorderRadius.circular(12)),
      child: const Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.shield, color: Color(0xFF16A34A), size: 20),
          SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text("Paiement 100% sécurisé", style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                Text("Vos informations sont chiffrées et traitées directement par Apple ou Google.", style: TextStyle(fontSize: 12, color: Color(0xFF4B5563))),
              ],
            ),
          )
        ],
      ),
    );
  }
}

class _FooterTerms extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: Color(0xFFE5E7EB)))),
      child: const Text(
        "En confirmant, vous acceptez le renouvellement automatique à 30€/mois après l'essai de 7 jours. Annulation possible à tout moment.",
        textAlign: TextAlign.center, style: TextStyle(fontSize: 12, color: Color(0xFF6B7280)),
      ),
    );
  }
}