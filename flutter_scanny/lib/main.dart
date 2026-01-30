import 'package:flutter/material.dart';

// Tes imports corrigés
import 'ui/language_selection.dart';
import 'ui/mode_selection.dart';
import 'ui/PremiumSalesPage.dart'; // Nom de fichier exact
import 'ui/AccountCreation.dart';   // Nom de fichier exact
import 'ui/NativeCheckout.dart';    // Nom de fichier exact
import 'ui/keyboard_activation.dart';
import 'ui/dashboard.dart';

void main() {
  runApp(const ScannyApp());
}

class ScannyApp extends StatelessWidget {
  const ScannyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Scanny AI',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        fontFamily: 'Inter', 
        scaffoldBackgroundColor: const Color(0xFFF9FAFB),
      ),
      home: const AppController(),
    );
  }
}

class AppController extends StatefulWidget {
  const AppController({super.key});

  @override
  State<AppController> createState() => _AppControllerState();
}

class _AppControllerState extends State<AppController> {
  // --- ÉTAT GLOBAL ---
  String currentStep = 'language'; 
  String selectedLanguage = '';
  String selectedMode = 'local'; 
  String userEmail = '';

  // --- LOGIQUE DE NAVIGATION ---

  void handleLanguageNext(String language) {
    setState(() {
      selectedLanguage = language;
      currentStep = 'mode';
    });
  }

  void handleModeNext(String mode) {
    setState(() {
      selectedMode = mode;
      if (mode == 'cloud') {
        currentStep = 'premium-sales';
      } else {
        currentStep = 'activation';
      }
    });
  }

  void handlePremiumSalesNext() {
    setState(() => currentStep = 'account');
  }

  void handleAccountNext(String email) {
    setState(() {
      userEmail = email;
      currentStep = 'checkout';
    });
  }

  void handleCheckoutComplete() {
    setState(() => currentStep = 'activation');
  }

  void handleActivationNext() {
    setState(() => currentStep = 'dashboard');
  }

  void handleBack() {
    setState(() {
      if (currentStep == 'mode') {
        currentStep = 'language';
      } else if (currentStep == 'premium-sales') {
        currentStep = 'mode';
      } else if (currentStep == 'account') {
        currentStep = 'premium-sales';
      } else if (currentStep == 'checkout') {
        currentStep = 'account';
      } else if (currentStep == 'activation') {
        currentStep = (selectedMode == 'cloud') ? 'checkout' : 'mode';
      } else if (currentStep == 'dashboard') {
        currentStep = 'activation';
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    // Utilisation du Switch avec les bons noms de paramètres issus de tes fichiers UI
    switch (currentStep) {
      case 'language':
        return LanguageSelection(onNext: handleLanguageNext);
        
      case 'mode':
        return ModeSelection(onNext: handleModeNext, onBack: handleBack);
        
      case 'premium-sales':
        return PremiumSalesPage(
          onStartTrial: handlePremiumSalesNext, // Vérifie bien que c'est onStartTrial dans ton fichier
          onBack: handleBack,
        );
        
      case 'account':
        return AccountCreation(
          onContinue: handleAccountNext, // Vérifie bien que c'est onContinue dans ton fichier
          onBack: handleBack,
        );
        
      case 'checkout':
        return NativeCheckout(
          email: userEmail,
          onComplete: handleCheckoutComplete, // Vérifie bien que c'est onComplete dans ton fichier
          onBack: handleBack,
        );
        
      case 'activation':
        return KeyboardActivation(
          onNext: handleActivationNext, 
          onBack: handleBack,
        );
        
      case 'dashboard':
        return Dashboard(
          language: selectedLanguage,
          mode: selectedMode,
        );
        
      default:
        return const Scaffold(body: Center(child: Text("Erreur de navigation")));
    }
  }
}