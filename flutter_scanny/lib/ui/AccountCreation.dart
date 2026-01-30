import 'package:flutter/material.dart';

class AccountCreation extends StatefulWidget {
  final Function(String email) onContinue;
  final VoidCallback onBack;

  const AccountCreation({
    super.key,
    required this.onContinue,
    required this.onBack,
  });

  @override
  State<AccountCreation> createState() => _AccountCreationState();
}

class _AccountCreationState extends State<AccountCreation> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _showPassword = false;
  
  String? _emailError;
  String? _passwordError;

  bool _validateEmail(String email) {
    final re = RegExp(r'[^\s@]+@[^\s@]+\.[^\s@]+');
    return re.hasMatch(email);
  }

  void _handleContinue() {
    setState(() {
      _emailError = null;
      _passwordError = null;

      final email = _emailController.text.trim();
      final password = _passwordController.text;

      if (email.isEmpty) {
        _emailError = "L'email est requis";
      } else if (!_validateEmail(email)) {
        _emailError = "Email invalide";
      }

      if (password.isEmpty) {
        _passwordError = "Le mot de passe est requis";
      } else if (password.length < 8) {
        _passwordError = "Minimum 8 caractères";
      }

      if (_emailError == null && _passwordError == null) {
        widget.onContinue(email);
      }
    });
  }

  void _handleSocialLogin(String provider) {
    // Simule le OAuth flow du React
    widget.onContinue("user@${provider.toLowerCase()}.com");
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF9FAFB), // bg-gray-50
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 48),
                child: Column(
                  children: [
                    // Bouton Retour
                    Align(
                      alignment: Alignment.centerLeft,
                      child: GestureDetector(
                        onTap: widget.onBack,
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text("← Retour", style: TextStyle(color: Color(0xFF2563EB), fontSize: 16, fontWeight: FontWeight.w500)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 32),

                    // Header
                    Center(
                      child: Column(
                        children: [
                          Container(
                            width: 64, height: 64,
                            decoration: BoxDecoration(
                              color: const Color(0xFF2563EB),
                              borderRadius: BorderRadius.circular(20), // rounded-2xl
                            ),
                            child: const Center(child: Text("✨", style: TextStyle(fontSize: 32))),
                          ),
                          const SizedBox(height: 24),
                          const Text("Créer votre compte Scanny", style: TextStyle(fontSize: 28, fontWeight: FontWeight.bold), textAlign: TextAlign.center),
                          const SizedBox(height: 8),
                          const Text("Commencez votre essai gratuit de 7 jours", style: TextStyle(color: Color(0xFF4B5563), fontSize: 16)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 32),

                    // Social Buttons
                    _SocialButton(
                      label: "Continuer avec Apple",
                      icon: const Icon(Icons.apple, size: 24),
                      onTap: () => _handleSocialLogin("Apple"),
                    ),
                    const SizedBox(height: 12),
                    _SocialButton(
                      label: "Continuer avec Google",
                      icon: Image.network('https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Google_%22G%22_logo.svg/1200px-Google_%22G%22_logo.svg.png', width: 20),
                      onTap: () => _handleSocialLogin("Google"),
                    ),

                    const SizedBox(height: 24),

                    // Séparateur "ou par email"
                    const Row(
                      children: [
                        Expanded(child: Divider(color: Color(0xFFD1D5DB))),
                        Padding(
                          padding: EdgeInsets.symmetric(horizontal: 16),
                          child: Text("ou par email", style: TextStyle(color: Color(0xFF6B7280), fontSize: 14)),
                        ),
                        Expanded(child: Divider(color: Color(0xFFD1D5DB))),
                      ],
                    ),

                    const SizedBox(height: 24),

                    // Formulaire Email
                    _InputField(
                      label: "Adresse email",
                      controller: _emailController,
                      hint: "votre@email.com",
                      prefixIcon: Icons.mail_outline,
                      errorText: _emailError,
                      keyboardType: TextInputType.emailAddress,
                    ),
                    const SizedBox(height: 16),

                    // Formulaire Password
                    _InputField(
                      label: "Mot de passe",
                      controller: _passwordController,
                      hint: "Minimum 8 caractères",
                      prefixIcon: Icons.lock_outline,
                      errorText: _passwordError,
                      obscureText: !_showPassword,
                      suffixIcon: GestureDetector(
                        onTap: () => setState(() => _showPassword = !_showPassword),
                        child: Icon(_showPassword ? Icons.visibility_off : Icons.visibility, color: const Color(0xFF9CA3AF)),
                      ),
                    ),

                    const SizedBox(height: 24),

                    // Bouton Continuer
                    SizedBox(
                      width: double.infinity,
                      height: 56,
                      child: ElevatedButton(
                        onPressed: _handleContinue,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF2563EB),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          elevation: 0,
                        ),
                        child: const Text("Continuer", style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w600)),
                      ),
                    ),

                    const SizedBox(height: 16),
                    const _TermsText(),
                  ],
                ),
              ),
            ),
            // Bottom Badge
            const _TrustBadge(),
          ],
        ),
      ),
    );
  }
}

// --- SOUS-COMPOSANTS ---

class _SocialButton extends StatelessWidget {
  final String label;
  final Widget icon;
  final VoidCallback onTap;

  const _SocialButton({required this.label, required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 52,
        decoration: BoxDecoration(
          color: Colors.white,
          border: Border.all(color: const Color(0xFFD1D5DB)),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            icon,
            const SizedBox(width: 12),
            Text(label, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w500, color: Color(0xFF374151))),
          ],
        ),
      ),
    );
  }
}

class _InputField extends StatelessWidget {
  final String label;
  final String hint;
  final IconData prefixIcon;
  final TextEditingController controller;
  final String? errorText;
  final bool obscureText;
  final Widget? suffixIcon;
  final TextInputType? keyboardType;

  const _InputField({
    required this.label,
    required this.hint,
    required this.prefixIcon,
    required this.controller,
    this.errorText,
    this.obscureText = false,
    this.suffixIcon,
    this.keyboardType,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: Color(0xFF374151))),
        const SizedBox(height: 8),
        TextField(
          controller: controller,
          obscureText: obscureText,
          keyboardType: keyboardType,
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: const TextStyle(color: Color(0xFF9CA3AF)),
            prefixIcon: Icon(prefixIcon, color: const Color(0xFF9CA3AF)),
            suffixIcon: suffixIcon,
            filled: true,
            fillColor: Colors.white,
            contentPadding: const EdgeInsets.symmetric(vertical: 16),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFFD1D5DB))),
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: errorText != null ? Colors.red : const Color(0xFFD1D5DB))),
            focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFF2563EB), width: 2)),
          ),
        ),
        if (errorText != null) ...[
          const SizedBox(height: 4),
          Text(errorText!, style: const TextStyle(color: Colors.red, fontSize: 12)),
        ],
      ],
    );
  }
}

class _TermsText extends StatelessWidget {
  const _TermsText();
  @override
  Widget build(BuildContext context) {
    return const Text.rich(
      TextSpan(
        text: "En continuant, vous acceptez nos ",
        style: TextStyle(fontSize: 12, color: Color(0xFF6B7280)),
        children: [
          TextSpan(text: "Conditions d'utilisation", style: TextStyle(color: Color(0xFF2563EB))),
          TextSpan(text: " et notre "),
          TextSpan(text: "Politique de confidentialité", style: TextStyle(color: Color(0xFF2563EB))),
        ],
      ),
      textAlign: TextAlign.center,
    );
  }
}

class _TrustBadge extends StatelessWidget {
  const _TrustBadge();
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: Color(0xFFE5E7EB))),
      ),
      child: const Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          _BadgeItem(icon: "🔒", label: "Paiement sécurisé"),
          SizedBox(width: 24),
          _BadgeItem(icon: "✓", label: "Sans engagement"),
        ],
      ),
    );
  }
}

class _BadgeItem extends StatelessWidget {
  final String icon;
  final String label;
  const _BadgeItem({required this.icon, required this.label});
  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Text(icon, style: const TextStyle(fontSize: 14)),
        const SizedBox(width: 8),
        Text(label, style: const TextStyle(fontSize: 13, color: Color(0xFF4B5563))),
      ],
    );
  }
}