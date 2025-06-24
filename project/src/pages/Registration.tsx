import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { emailService } from '../lib/email-service';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { BackButton } from '../components/ui/back-button';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Check, X, Phone, Building2, User, Mail, Lock, Zap, MapPin } from 'lucide-react';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';
import PinInput from 'react-pin-input';
import { Annexe21Service } from '../services/annexe21-service';

interface FormData {
  userType: 'producteur' | 'consommateur';
  registrationType: 'particulier' | 'entreprise';
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  password: string;
  confirmPassword: string;
  siret: string;
  companyData: any;
  contactFirstName: string;
  contactLastName: string;
  prm: string;
  power: string;
  tariff: string;
  address: string;
  coordinates: { latitude: number; longitude: number } | null;
}

interface StepConfig {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}

export const Registration = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const userType = searchParams.get('type') as 'producteur' | 'consommateur' || 'producteur';

  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isValidatingCompany, setIsValidatingCompany] = useState(false);
  const [phoneVerificationSent, setPhoneVerificationSent] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);

  const [formData, setFormData] = useState<FormData>({
    userType,
    registrationType: 'particulier',
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    password: '',
    confirmPassword: '',
    siret: '',
    companyData: null,
    contactFirstName: '',
    contactLastName: '',
    prm: '',
    power: '',
    tariff: '',
    address: '',
    coordinates: null
  });

  // Helper function to format phone number to E.164 format
  const formatPhoneToE164 = (phone: string): string => {
    if (!phone) return '';
    
    // If phone already starts with +, return as is
    if (phone.startsWith('+')) {
      return phone;
    }
    
    // If phone starts with country code without +, add +
    if (phone.match(/^[1-9]\d{6,14}$/)) {
      return `+${phone}`;
    }
    
    // Default to French number if no country code
    if (phone.startsWith('0')) {
      return `+33${phone.substring(1)}`;
    }
    
    return phone;
  };

  // Helper function to validate E.164 phone format
  const isValidE164Phone = (phone: string): boolean => {
    if (!phone) return false;
    // E.164 format: + followed by 1-15 digits
    return /^\+[1-9]\d{6,14}$/.test(phone);
  };

  const getStepConfig = (step: number): StepConfig => {
    const isProducer = formData.userType === 'producteur';
    const isIndividual = formData.registrationType === 'particulier';
    const isCompany = formData.registrationType === 'entreprise';

    const configs: Record<string, StepConfig> = {
      // Step 1: Type selection (common)
      '1': {
        title: 'Type de profil',
        subtitle: 'Êtes-vous un particulier ou une entreprise ?',
        icon: <User className="w-6 h-6" />
      },
      
      // Consumer Individual: 7 steps
      'consommateur-particulier-2': {
        title: 'Numéro PRM',
        subtitle: 'Saisissez votre Point de Référence et de Mesure',
        icon: <Zap className="w-6 h-6" />
      },
      'consommateur-particulier-3': {
        title: 'Adresse',
        subtitle: 'Où se situe votre installation ?',
        icon: <MapPin className="w-6 h-6" />
      },
      'consommateur-particulier-4': {
        title: 'Adresse email',
        subtitle: 'Votre adresse email de connexion',
        icon: <Mail className="w-6 h-6" />
      },
      'consommateur-particulier-5': {
        title: 'Informations personnelles',
        subtitle: 'Vos nom et prénom',
        icon: <User className="w-6 h-6" />
      },
      'consommateur-particulier-6': {
        title: 'Vérification téléphone',
        subtitle: 'Confirmez votre numéro de téléphone',
        icon: <Phone className="w-6 h-6" />
      },
      'consommateur-particulier-7': {
        title: 'Mot de passe',
        subtitle: 'Créez votre mot de passe sécurisé',
        icon: <Lock className="w-6 h-6" />
      },

      // Consumer Company: 6 steps
      'consommateur-entreprise-2': {
        title: 'Numéro PRM',
        subtitle: 'Saisissez votre Point de Référence et de Mesure',
        icon: <Zap className="w-6 h-6" />
      },
      'consommateur-entreprise-3': {
        title: 'Adresse email',
        subtitle: 'Votre adresse email de connexion',
        icon: <Mail className="w-6 h-6" />
      },
      'consommateur-entreprise-4': {
        title: 'Informations entreprise',
        subtitle: 'Numéro SIRET de votre entreprise',
        icon: <Building2 className="w-6 h-6" />
      },
      'consommateur-entreprise-5': {
        title: 'Personne de contact',
        subtitle: 'Vos informations de contact',
        icon: <User className="w-6 h-6" />
      },
      'consommateur-entreprise-6': {
        title: 'Mot de passe',
        subtitle: 'Créez votre mot de passe sécurisé',
        icon: <Lock className="w-6 h-6" />
      },

      // Producer Individual: 8 steps
      'producteur-particulier-2': {
        title: 'Adresse email',
        subtitle: 'Votre adresse email de connexion',
        icon: <Mail className="w-6 h-6" />
      },
      'producteur-particulier-3': {
        title: 'Informations personnelles',
        subtitle: 'Vos nom et prénom',
        icon: <User className="w-6 h-6" />
      },
      'producteur-particulier-4': {
        title: 'Vérification téléphone',
        subtitle: 'Confirmez votre numéro de téléphone',
        icon: <Phone className="w-6 h-6" />
      },
      'producteur-particulier-5': {
        title: 'Mot de passe',
        subtitle: 'Créez votre mot de passe sécurisé',
        icon: <Lock className="w-6 h-6" />
      },
      'producteur-particulier-6': {
        title: 'Installation - PRM',
        subtitle: 'Point de Référence et de Mesure de votre installation',
        icon: <Zap className="w-6 h-6" />
      },
      'producteur-particulier-7': {
        title: 'Installation - Détails',
        subtitle: 'Puissance et tarification de votre installation',
        icon: <Zap className="w-6 h-6" />
      },
      'producteur-particulier-8': {
        title: 'Installation - Adresse',
        subtitle: 'Localisation de votre installation',
        icon: <MapPin className="w-6 h-6" />
      },

      // Producer Company: 7 steps
      'producteur-entreprise-2': {
        title: 'Adresse email',
        subtitle: 'Votre adresse email de connexion',
        icon: <Mail className="w-6 h-6" />
      },
      'producteur-entreprise-3': {
        title: 'Informations entreprise',
        subtitle: 'Numéro SIRET de votre entreprise',
        icon: <Building2 className="w-6 h-6" />
      },
      'producteur-entreprise-4': {
        title: 'Personne de contact',
        subtitle: 'Vos informations de contact',
        icon: <User className="w-6 h-6" />
      },
      'producteur-entreprise-5': {
        title: 'Mot de passe',
        subtitle: 'Créez votre mot de passe sécurisé',
        icon: <Lock className="w-6 h-6" />
      },
      'producteur-entreprise-6': {
        title: 'Installation - PRM',
        subtitle: 'Point de Référence et de Mesure de votre installation',
        icon: <Zap className="w-6 h-6" />
      },
      'producteur-entreprise-7': {
        title: 'Installation - Détails',
        subtitle: 'Puissance et tarification de votre installation',
        icon: <Zap className="w-6 h-6" />
      }
    };

    const key = step === 1 ? '1' : `${formData.userType}-${formData.registrationType}-${step}`;
    return configs[key] || { title: 'Étape', subtitle: '', icon: <User className="w-6 h-6" /> };
  };

  const getTotalSteps = () => {
    if (formData.userType === 'consommateur') {
      return formData.registrationType === 'particulier' ? 7 : 6;
    } else {
      return formData.registrationType === 'particulier' ? 8 : 7;
    }
  };

  const validateStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};

    if (step === 1) {
      if (!formData.registrationType) {
        newErrors.registrationType = 'Veuillez sélectionner un type de profil';
      }
    }

    // Email validation (different steps for different flows)
    const emailSteps = {
      'consommateur-particulier': 4,
      'consommateur-entreprise': 3,
      'producteur-particulier': 2,
      'producteur-entreprise': 2
    };
    const emailStep = emailSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof emailSteps];
    
    if (step === emailStep) {
      if (!formData.email) {
        newErrors.email = 'L\'adresse email est requise';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        newErrors.email = 'Format d\'email invalide';
      }
    }

    // PRM validation for consumers
    if (formData.userType === 'consommateur') {
      const prmStep = formData.registrationType === 'particulier' ? 2 : 2;
      if (step === prmStep) {
        if (!formData.prm) {
          newErrors.prm = 'Le numéro PRM est requis';
        } else if (!/^\d{14}$/.test(formData.prm)) {
          newErrors.prm = 'Le PRM doit contenir exactement 14 chiffres';
        }
      }
    }

    // Address validation for individual consumers
    if (formData.userType === 'consommateur' && formData.registrationType === 'particulier' && step === 3) {
      if (!formData.address) {
        newErrors.address = 'L\'adresse est requise';
      }
    }

    // Personal info validation for individuals
    if (formData.registrationType === 'particulier') {
      const personalInfoSteps = {
        'consommateur-particulier': 5,
        'producteur-particulier': 3
      };
      const personalInfoStep = personalInfoSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof personalInfoSteps];
      
      if (step === personalInfoStep) {
        if (!formData.firstName) {
          newErrors.firstName = 'Le prénom est requis';
        }
        if (!formData.lastName) {
          newErrors.lastName = 'Le nom est requis';
        }
        if (!formData.phone) {
          newErrors.phone = 'Le numéro de téléphone est requis';
        } else {
          const formattedPhone = formatPhoneToE164(formData.phone);
          if (!isValidE164Phone(formattedPhone)) {
            newErrors.phone = 'Format de téléphone invalide';
          }
        }
      }
    }

    // Company info validation
    if (formData.registrationType === 'entreprise') {
      const companySteps = {
        'consommateur-entreprise': 4,
        'producteur-entreprise': 3
      };
      const companyStep = companySteps[`${formData.userType}-${formData.registrationType}` as keyof typeof companySteps];
      
      if (step === companyStep) {
        if (!formData.siret) {
          newErrors.siret = 'Le numéro SIRET est requis';
        } else if (!/^\d{14}$/.test(formData.siret)) {
          newErrors.siret = 'Le SIRET doit contenir exactement 14 chiffres';
        }
      }
    }

    // Contact info validation for companies
    if (formData.registrationType === 'entreprise') {
      const contactSteps = {
        'consommateur-entreprise': 5,
        'producteur-entreprise': 4
      };
      const contactStep = contactSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof contactSteps];
      
      if (step === contactStep) {
        if (!formData.contactFirstName) {
          newErrors.contactFirstName = 'Le prénom du contact est requis';
        }
        if (!formData.contactLastName) {
          newErrors.contactLastName = 'Le nom du contact est requis';
        }
      }
    }

    // Password validation
    const passwordSteps = {
      'consommateur-particulier': 7,
      'consommateur-entreprise': 6,
      'producteur-particulier': 5,
      'producteur-entreprise': 5
    };
    const passwordStep = passwordSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof passwordSteps];
    
    if (step === passwordStep) {
      if (!formData.password) {
        newErrors.password = 'Le mot de passe est requis';
      } else if (formData.password.length < 8) {
        newErrors.password = 'Le mot de passe doit contenir au moins 8 caractères';
      }
      if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = 'Les mots de passe ne correspondent pas';
      }
    }

    // Producer installation validation
    if (formData.userType === 'producteur') {
      const prmSteps = {
        'producteur-particulier': 6,
        'producteur-entreprise': 6
      };
      const prmStep = prmSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof prmSteps];
      
      if (step === prmStep) {
        if (!formData.prm) {
          newErrors.prm = 'Le numéro PRM est requis';
        } else if (!/^\d{14}$/.test(formData.prm)) {
          newErrors.prm = 'Le PRM doit contenir exactement 14 chiffres';
        }
      }

      const detailsSteps = {
        'producteur-particulier': 7,
        'producteur-entreprise': 7
      };
      const detailsStep = detailsSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof detailsSteps];
      
      if (step === detailsStep) {
        if (!formData.power) {
          newErrors.power = 'La puissance est requise';
        } else if (isNaN(Number(formData.power)) || Number(formData.power) <= 0) {
          newErrors.power = 'La puissance doit être un nombre positif';
        }
        if (!formData.tariff) {
          newErrors.tariff = 'Le tarif est requis';
        } else if (isNaN(Number(formData.tariff)) || Number(formData.tariff) <= 0) {
          newErrors.tariff = 'Le tarif doit être un nombre positif';
        }
      }

      // Address validation for producer installations (individual only)
      if (formData.registrationType === 'particulier' && step === 8) {
        if (!formData.address) {
          newErrors.address = 'L\'adresse de l\'installation est requise';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (!validateStep(currentStep)) {
      return;
    }

    // Handle phone verification step
    const phoneSteps = {
      'consommateur-particulier': 6,
      'producteur-particulier': 4
    };
    const phoneStep = phoneSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof phoneSteps];
    
    if (currentStep === phoneStep && formData.registrationType === 'particulier') {
      if (!phoneVerificationSent) {
        await sendPhoneVerification();
        return;
      } else {
        // Verify the code before proceeding
        if (!await verifyPhoneCode()) {
          return;
        }
      }
    }

    // Handle company validation
    if (formData.registrationType === 'entreprise') {
      const companySteps = {
        'consommateur-entreprise': 4,
        'producteur-entreprise': 3
      };
      const companyStep = companySteps[`${formData.userType}-${formData.registrationType}` as keyof typeof companySteps];
      
      if (currentStep === companyStep && !formData.companyData) {
        await validateCompany();
        return;
      }
    }

    setCurrentStep(currentStep + 1);
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      
      // Reset phone verification if going back from phone step
      const phoneSteps = {
        'consommateur-particulier': 6,
        'producteur-particulier': 4
      };
      const phoneStep = phoneSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof phoneSteps];
      
      if (currentStep === phoneStep + 1) {
        setPhoneVerificationSent(false);
        setVerificationCode('');
      }
    }
  };

  const sendPhoneVerification = async () => {
    setIsLoading(true);
    try {
      // Simulate SMS sending
      console.log('📱 Envoi SMS de vérification au:', formData.phone);
      
      // In test mode, we simulate the SMS
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setPhoneVerificationSent(true);
      console.log('✅ SMS de vérification envoyé (simulé)');
      console.log('🔑 Code de test: 1234');
      
    } catch (error) {
      console.error('❌ Erreur envoi SMS:', error);
      setErrors({ phone: 'Erreur lors de l\'envoi du SMS' });
    } finally {
      setIsLoading(false);
    }
  };

  const verifyPhoneCode = async (): Promise<boolean> => {
    setIsVerifyingCode(true);
    try {
      console.log('🔍 Vérification du code:', verificationCode);
      
      // FIXED: Accept "1234" as the valid test code
      if (verificationCode === '1234') {
        console.log('✅ Code de vérification correct');
        return true;
      } else {
        console.log('❌ Code de vérification incorrect');
        setErrors({ verificationCode: 'Code de vérification incorrect' });
        return false;
      }
      
    } catch (error) {
      console.error('❌ Erreur vérification code:', error);
      setErrors({ verificationCode: 'Erreur lors de la vérification' });
      return false;
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const validateCompany = async () => {
    setIsValidatingCompany(true);
    try {
      console.log('🏢 Validation SIRET:', formData.siret);
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/insee?siret=${formData.siret}`,
        {
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Erreur API INSEE: ${response.status}`);
      }

      const data = await response.json();
      console.log('✅ Données entreprise récupérées:', data);

      if (data.etablissement) {
        const etablissement = data.etablissement;
        const uniteLegale = data.etablissement.uniteLegale;

        // Transform Lambert 93 coordinates to WGS84 if available
        let coordinates = null;
        if (etablissement.adresseEtablissement?.coordonneeLambertAbscisseEtablissement && 
            etablissement.adresseEtablissement?.coordonneeLambertOrdonneeEtablissement) {
          
          const lambertX = parseFloat(etablissement.adresseEtablissement.coordonneeLambertAbscisseEtablissement);
          const lambertY = parseFloat(etablissement.adresseEtablissement.coordonneeLambertOrdonneeEtablissement);
          
          // Simple approximation for Lambert 93 to WGS84 conversion
          // For production, use a proper coordinate transformation library
          const longitude = (lambertX - 700000) / 111320;
          const latitude = (lambertY - 6600000) / 111320 + 46.5;
          
          coordinates = { latitude, longitude };
          console.log('📍 Coordonnées calculées:', coordinates);
        }

        const companyData = {
          siren: uniteLegale?.siren,
          siret: etablissement.siret,
          dateCreationEtablissement: etablissement.dateCreationEtablissement,
          trancheEffectifsEtablissement: etablissement.trancheEffectifsEtablissement,
          activitePrincipaleRegistreMetiersEtablissement: etablissement.activitePrincipaleRegistreMetiersEtablissement,
          categorieJuridiqueUniteLegale: uniteLegale?.categorieJuridiqueUniteLegale,
          denominationUniteLegale: uniteLegale?.denominationUniteLegale,
          sigleUniteLegale: uniteLegale?.sigleUniteLegale,
          activitePrincipaleUniteLegale: uniteLegale?.activitePrincipaleUniteLegale,
          nomenclatureActivitePrincipaleUniteLegale: uniteLegale?.nomenclatureActivitePrincipaleUniteLegale,
          complementAdresseEtablissement: etablissement.adresseEtablissement?.complementAdresseEtablissement,
          numeroVoieEtablissement: etablissement.adresseEtablissement?.numeroVoieEtablissement,
          indiceRepetitionEtablissement: etablissement.adresseEtablissement?.indiceRepetitionEtablissement,
          typeVoieEtablissement: etablissement.adresseEtablissement?.typeVoieEtablissement,
          libelleVoieEtablissement: etablissement.adresseEtablissement?.libelleVoieEtablissement,
          codePostalEtablissement: etablissement.adresseEtablissement?.codePostalEtablissement,
          libelleCommuneEtablissement: etablissement.adresseEtablissement?.libelleCommuneEtablissement,
          codeCommuneEtablissement: etablissement.adresseEtablissement?.codeCommuneEtablissement,
          codeCedexEtablissement: etablissement.adresseEtablissement?.codeCedexEtablissement,
          coordonneeLambertAbscisseEtablissement: etablissement.adresseEtablissement?.coordonneeLambertAbscisseEtablissement,
          coordonneeLambertOrdonneeEtablissement: etablissement.adresseEtablissement?.coordonneeLambertOrdonneeEtablissement
        };

        // Build full address
        const addressParts = [
          companyData.numeroVoieEtablissement,
          companyData.typeVoieEtablissement,
          companyData.libelleVoieEtablissement,
          companyData.complementAdresseEtablissement,
          companyData.codePostalEtablissement,
          companyData.libelleCommuneEtablissement
        ].filter(Boolean);
        
        const fullAddress = addressParts.join(' ');

        setFormData(prev => ({
          ...prev,
          companyData,
          address: fullAddress,
          coordinates
        }));

        setCurrentStep(currentStep + 1);
      } else {
        setErrors({ siret: 'Entreprise non trouvée' });
      }
    } catch (error) {
      console.error('❌ Erreur validation entreprise:', error);
      setErrors({ siret: 'Erreur lors de la validation du SIRET' });
    } finally {
      setIsValidatingCompany(false);
    }
  };

  const geocodeAddress = async (address: string) => {
    try {
      console.log('🗺️ Géocodage de l\'adresse:', address);
      
      // Simple geocoding simulation for demo
      // In production, use a real geocoding service
      const mockCoordinates = {
        latitude: 48.8566 + (Math.random() - 0.5) * 0.1,
        longitude: 2.3522 + (Math.random() - 0.5) * 0.1
      };
      
      console.log('📍 Coordonnées simulées:', mockCoordinates);
      return mockCoordinates;
      
    } catch (error) {
      console.error('❌ Erreur géocodage:', error);
      return null;
    }
  };

  const handleRegister = async () => {
    if (!validateStep(currentStep)) {
      return;
    }

    setIsLoading(true);
    try {
      console.log('🚀 Début de l\'inscription:', formData);

      // Geocode address if not already done
      if (formData.address && !formData.coordinates) {
        const coordinates = await geocodeAddress(formData.address);
        if (coordinates) {
          setFormData(prev => ({ ...prev, coordinates }));
        }
      }

      // Format phone number to E.164 before saving
      const formattedPhone = formatPhoneToE164(formData.phone);
      console.log('📞 Téléphone formaté:', formattedPhone);

      // Validate phone format before proceeding
      if (formattedPhone && !isValidE164Phone(formattedPhone)) {
        setErrors({ phone: 'Format de téléphone invalide' });
        return;
      }

      // Prepare user metadata
      const userMetadata = {
        user_type: formData.userType,
        registration_type: formData.registrationType,
        first_name: formData.registrationType === 'particulier' ? formData.firstName : formData.contactFirstName,
        last_name: formData.registrationType === 'particulier' ? formData.lastName : formData.contactLastName,
        phone: formattedPhone,
        ...(formData.registrationType === 'entreprise' && {
          siret: formData.siret,
          company_data: formData.companyData
        }),
        ...(formData.userType === 'producteur' && {
          prm: formData.prm,
          power: formData.power,
          tariff: formData.tariff
        }),
        ...(formData.userType === 'consommateur' && {
          prm: formData.prm
        }),
        address: formData.address,
        coordinates: formData.coordinates
      };

      console.log('📋 Métadonnées utilisateur:', userMetadata);

      // Create user account
      const { data: authData, error: authError } = await emailService.signUp(
        formData.email,
        formData.password,
        {
          data: userMetadata,
          emailRedirectTo: `${window.location.origin}/confirm`
        }
      );

      if (authError) {
        if (authError.name === 'EmailAlreadyRegistered') {
          setErrors({ email: 'Cette adresse email est déjà utilisée' });
          return;
        }
        throw authError;
      }

      console.log('✅ Utilisateur créé:', authData);

      if (authData.user) {
        // Prepare profile data with properly formatted phone
        const profileData = {
          id: authData.user.id,
          user_id: authData.user.id,
          contact_email: formData.email,
          contact_prenom: formData.registrationType === 'particulier' ? formData.firstName : formData.contactFirstName,
          contact_nom: formData.registrationType === 'particulier' ? formData.lastName : formData.contactLastName,
          contact_telephone: formattedPhone || null, // Use formatted phone or null if empty
          statut: '1',
          ...(formData.registrationType === 'entreprise' && formData.companyData),
          ...(formData.coordinates && {
            latitude: formData.coordinates.latitude,
            longitude: formData.coordinates.longitude
          }),
          adresse: formData.address
        };

        // Add consumer-specific data
        if (formData.userType === 'consommateur') {
          profileData.prm = formData.prm;
        }

        console.log('👤 Données profil:', profileData);

        // Insert profile data
        const tableName = formData.userType === 'producteur' ? 'producteurs' : 'consommateurs';
        const { data: profileResult, error: profileError } = await supabase
          .from(tableName)
          .insert([profileData])
          .select()
          .single();

        if (profileError) {
          console.error('❌ Erreur insertion profil:', profileError);
          throw new Error(`Erreur lors de la création du profil: ${profileError.message}`);
        }

        console.log('✅ Profil créé:', profileResult);

        // For producers, create installation data
        if (formData.userType === 'producteur') {
          const installationData = {
            producteur_id: profileResult.id,
            prm: formData.prm,
            puissance: parseFloat(formData.power),
            tarif_base: parseFloat(formData.tariff),
            adresse: formData.address,
            ...(formData.coordinates && {
              latitude: formData.coordinates.latitude,
              longitude: formData.coordinates.longitude
            })
          };

          console.log('⚡ Données installation:', installationData);

          const { data: installationResult, error: installationError } = await supabase
            .from('installations')
            .insert([installationData])
            .select()
            .single();

          if (installationError) {
            console.error('❌ Erreur insertion installation:', installationError);
            throw new Error(`Erreur lors de la création de l'installation: ${installationError.message}`);
          }

          console.log('✅ Installation créée:', installationResult);

          // Generate Annexe 21 for producers
          try {
            console.log('📄 Génération Annexe 21...');
            const annexe21Result = await Annexe21Service.generateCompleteAnnexe21(
              installationResult.id,
              profileResult
            );
            console.log('✅ Annexe 21 générée:', annexe21Result);
          } catch (annexe21Error) {
            console.warn('⚠️ Erreur génération Annexe 21 (non bloquante):', annexe21Error.message);
          }
        }

        // Store verification data for confirmation page
        const verificationData = {
          userType: formData.userType,
          registrationType: formData.registrationType,
          email: formData.email,
          tableName,
          recordId: profileResult.id
        };

        sessionStorage.setItem('kinjo_verification_data', JSON.stringify(verificationData));

        // Redirect to confirmation page
        navigate('/confirm?verification=true');
      }

    } catch (error) {
      console.error('❌ Erreur inscription:', error);
      setErrors({ general: error.message || 'Une erreur est survenue lors de l\'inscription' });
    } finally {
      setIsLoading(false);
    }
  };

  const updateFormData = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const stepConfig = getStepConfig(currentStep);
  const totalSteps = getTotalSteps();
  const progress = (currentStep / totalSteps) * 100;

  const isPhoneStep = () => {
    const phoneSteps = {
      'consommateur-particulier': 6,
      'producteur-particulier': 4
    };
    const phoneStep = phoneSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof phoneSteps];
    return currentStep === phoneStep && formData.registrationType === 'particulier';
  };

  const isLastStep = () => {
    return currentStep === totalSteps;
  };

  const renderStepContent = () => {
    // Step 1: Type selection
    if (currentStep === 1) {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <button
              type="button"
              onClick={() => updateFormData('registrationType', 'particulier')}
              className={`p-4 border-2 rounded-xl text-left transition-all ${
                formData.registrationType === 'particulier'
                  ? 'border-[#92C55E] bg-[#92C55E]/10'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center space-x-3">
                <User className="w-6 h-6 text-[#92C55E]" />
                <div>
                  <h3 className="font-medium">Particulier</h3>
                  <p className="text-sm text-gray-600">Personne physique</p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => updateFormData('registrationType', 'entreprise')}
              className={`p-4 border-2 rounded-xl text-left transition-all ${
                formData.registrationType === 'entreprise'
                  ? 'border-[#92C55E] bg-[#92C55E]/10'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Building2 className="w-6 h-6 text-[#92C55E]" />
                <div>
                  <h3 className="font-medium">Entreprise</h3>
                  <p className="text-sm text-gray-600">Personne morale</p>
                </div>
              </div>
            </button>
          </div>
          {errors.registrationType && (
            <p className="text-red-500 text-sm">{errors.registrationType}</p>
          )}
        </div>
      );
    }

    // Email step
    const emailSteps = {
      'consommateur-particulier': 4,
      'consommateur-entreprise': 3,
      'producteur-particulier': 2,
      'producteur-entreprise': 2
    };
    const emailStep = emailSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof emailSteps];
    
    if (currentStep === emailStep) {
      return (
        <div className="space-y-4">
          <Input
            type="email"
            placeholder="votre.email@exemple.com"
            value={formData.email}
            onChange={(e) => updateFormData('email', e.target.value)}
            className="h-12"
          />
          {errors.email && <p className="text-red-500 text-sm">{errors.email}</p>}
        </div>
      );
    }

    // PRM step for consumers
    if (formData.userType === 'consommateur') {
      const prmStep = formData.registrationType === 'particulier' ? 2 : 2;
      if (currentStep === prmStep) {
        return (
          <div className="space-y-4">
            <Input
              type="text"
              placeholder="12345678901234"
              value={formData.prm}
              onChange={(e) => updateFormData('prm', e.target.value.replace(/\D/g, '').slice(0, 14))}
              className="h-12 text-center text-lg tracking-wider"
              maxLength={14}
            />
            <div className="text-sm text-gray-600 space-y-2">
              <p>Le PRM (Point de Référence et de Mesure) est un identifiant unique de 14 chiffres.</p>
              <p>Vous le trouverez sur votre facture d'électricité ou votre contrat ENEDIS.</p>
            </div>
            {errors.prm && <p className="text-red-500 text-sm">{errors.prm}</p>}
          </div>
        );
      }
    }

    // Address step for individual consumers
    if (formData.userType === 'consommateur' && formData.registrationType === 'particulier' && currentStep === 3) {
      return (
        <div className="space-y-4">
          <Input
            type="text"
            placeholder="123 Rue de la République, 75001 Paris"
            value={formData.address}
            onChange={(e) => updateFormData('address', e.target.value)}
            className="h-12"
          />
          <div className="text-sm text-gray-600">
            <p>Saisissez l'adresse complète de votre installation de consommation.</p>
          </div>
          {errors.address && <p className="text-red-500 text-sm">{errors.address}</p>}
        </div>
      );
    }

    // Personal info step for individuals
    if (formData.registrationType === 'particulier') {
      const personalInfoSteps = {
        'consommateur-particulier': 5,
        'producteur-particulier': 3
      };
      const personalInfoStep = personalInfoSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof personalInfoSteps];
      
      if (currentStep === personalInfoStep) {
        return (
          <div className="space-y-4">
            <Input
              type="text"
              placeholder="Prénom"
              value={formData.firstName}
              onChange={(e) => updateFormData('firstName', e.target.value)}
              className="h-12"
            />
            {errors.firstName && <p className="text-red-500 text-sm">{errors.firstName}</p>}
            
            <Input
              type="text"
              placeholder="Nom"
              value={formData.lastName}
              onChange={(e) => updateFormData('lastName', e.target.value)}
              className="h-12"
            />
            {errors.lastName && <p className="text-red-500 text-sm">{errors.lastName}</p>}
            
            <div className="space-y-2">
              <PhoneInput
                country={'fr'}
                value={formData.phone}
                onChange={(phone) => {
                  // PhoneInput returns the full number with country code
                  const formattedPhone = phone.startsWith('+') ? phone : `+${phone}`;
                  updateFormData('phone', formattedPhone);
                }}
                inputStyle={{
                  width: '100%',
                  height: '48px',
                  fontSize: '16px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px'
                }}
                containerStyle={{
                  width: '100%'
                }}
              />
              {errors.phone && <p className="text-red-500 text-sm">{errors.phone}</p>}
            </div>
          </div>
        );
      }
    }

    // Phone verification step for individuals
    if (isPhoneStep()) {
      if (!phoneVerificationSent) {
        return (
          <div className="space-y-4 text-center">
            <div className="w-16 h-16 bg-[#92C55E]/10 rounded-full flex items-center justify-center mx-auto">
              <Phone className="w-8 h-8 text-[#92C55E]" />
            </div>
            <div className="space-y-2">
              <p className="text-gray-600">
                Nous allons envoyer un code de vérification au numéro :
              </p>
              <p className="font-medium text-lg">{formData.phone}</p>
            </div>
          </div>
        );
      } else {
        return (
          <div className="space-y-6 text-center">
            <div className="w-16 h-16 bg-[#92C55E]/10 rounded-full flex items-center justify-center mx-auto">
              <Phone className="w-8 h-8 text-[#92C55E]" />
            </div>
            <div className="space-y-2">
              <p className="text-gray-600">
                Saisissez le code de vérification envoyé au :
              </p>
              <p className="font-medium">{formData.phone}</p>
            </div>
            
            <div className="flex justify-center">
              <PinInput
                length={4}
                initialValue=""
                onChange={(value) => {
                  setVerificationCode(value);
                  if (errors.verificationCode) {
                    setErrors(prev => ({ ...prev, verificationCode: '' }));
                  }
                }}
                type="numeric"
                inputMode="number"
                style={{
                  display: 'flex',
                  gap: '12px'
                }}
                inputStyle={{
                  borderColor: errors.verificationCode ? '#ef4444' : '#e5e7eb',
                  borderWidth: '2px',
                  borderRadius: '8px',
                  width: '48px',
                  height: '48px',
                  fontSize: '18px',
                  textAlign: 'center',
                  backgroundColor: 'white'
                }}
                inputFocusStyle={{
                  borderColor: '#92C55E',
                  outline: 'none'
                }}
                autoSelect={true}
                regexCriteria={/^[ A-Za-z0-9_@./#&+-]*$/}
              />
            </div>

            {errors.verificationCode && (
              <p className="text-red-500 text-sm">{errors.verificationCode}</p>
            )}

            <div className="text-sm text-gray-500 space-y-2">
              <p>💡 Mode test : utilisez le code <strong>1234</strong></p>
              <button
                type="button"
                onClick={() => {
                  setPhoneVerificationSent(false);
                  setVerificationCode('');
                }}
                className="text-[#92C55E] hover:underline"
              >
                Renvoyer le code
              </button>
            </div>
          </div>
        );
      }
    }

    // Company info step
    if (formData.registrationType === 'entreprise') {
      const companySteps = {
        'consommateur-entreprise': 4,
        'producteur-entreprise': 3
      };
      const companyStep = companySteps[`${formData.userType}-${formData.registrationType}` as keyof typeof companySteps];
      
      if (currentStep === companyStep) {
        return (
          <div className="space-y-4">
            <Input
              type="text"
              placeholder="12345678901234"
              value={formData.siret}
              onChange={(e) => updateFormData('siret', e.target.value.replace(/\D/g, '').slice(0, 14))}
              className="h-12 text-center text-lg tracking-wider"
              maxLength={14}
            />
            <div className="text-sm text-gray-600">
              <p>Le SIRET est un identifiant unique de 14 chiffres de votre établissement.</p>
            </div>
            {errors.siret && <p className="text-red-500 text-sm">{errors.siret}</p>}
            
            {formData.companyData && (
              <div className="mt-4 p-4 bg-green-50 rounded-lg">
                <h4 className="font-medium text-green-800 mb-2">✅ Entreprise validée</h4>
                <div className="text-sm text-green-700 space-y-1">
                  <p><strong>Dénomination :</strong> {formData.companyData.denominationUniteLegale}</p>
                  <p><strong>Adresse :</strong> {formData.address}</p>
                </div>
              </div>
            )}
          </div>
        );
      }
    }

    // Contact info step for companies
    if (formData.registrationType === 'entreprise') {
      const contactSteps = {
        'consommateur-entreprise': 5,
        'producteur-entreprise': 4
      };
      const contactStep = contactSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof contactSteps];
      
      if (currentStep === contactStep) {
        return (
          <div className="space-y-4">
            <Input
              type="text"
              placeholder="Prénom du contact"
              value={formData.contactFirstName}
              onChange={(e) => updateFormData('contactFirstName', e.target.value)}
              className="h-12"
            />
            {errors.contactFirstName && <p className="text-red-500 text-sm">{errors.contactFirstName}</p>}
            
            <Input
              type="text"
              placeholder="Nom du contact"
              value={formData.contactLastName}
              onChange={(e) => updateFormData('contactLastName', e.target.value)}
              className="h-12"
            />
            {errors.contactLastName && <p className="text-red-500 text-sm">{errors.contactLastName}</p>}
          </div>
        );
      }
    }

    // Password step
    const passwordSteps = {
      'consommateur-particulier': 7,
      'consommateur-entreprise': 6,
      'producteur-particulier': 5,
      'producteur-entreprise': 5
    };
    const passwordStep = passwordSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof passwordSteps];
    
    if (currentStep === passwordStep) {
      return (
        <div className="space-y-4">
          <div className="relative">
            <Input
              type={showPassword ? 'text' : 'password'}
              placeholder="Mot de passe"
              value={formData.password}
              onChange={(e) => updateFormData('password', e.target.value)}
              className="h-12 pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {errors.password && <p className="text-red-500 text-sm">{errors.password}</p>}
          
          <div className="relative">
            <Input
              type={showConfirmPassword ? 'text' : 'password'}
              placeholder="Confirmer le mot de passe"
              value={formData.confirmPassword}
              onChange={(e) => updateFormData('confirmPassword', e.target.value)}
              className="h-12 pr-12"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
            >
              {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {errors.confirmPassword && <p className="text-red-500 text-sm">{errors.confirmPassword}</p>}
          
          <div className="text-sm text-gray-600">
            <p>Le mot de passe doit contenir au moins 8 caractères.</p>
          </div>
        </div>
      );
    }

    // Producer installation steps
    if (formData.userType === 'producteur') {
      const prmSteps = {
        'producteur-particulier': 6,
        'producteur-entreprise': 6
      };
      const prmStep = prmSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof prmSteps];
      
      if (currentStep === prmStep) {
        return (
          <div className="space-y-4">
            <Input
              type="text"
              placeholder="12345678901234"
              value={formData.prm}
              onChange={(e) => updateFormData('prm', e.target.value.replace(/\D/g, '').slice(0, 14))}
              className="h-12 text-center text-lg tracking-wider"
              maxLength={14}
            />
            <div className="text-sm text-gray-600 space-y-2">
              <p>Le PRM (Point de Référence et de Mesure) est un identifiant unique de 14 chiffres de votre installation de production.</p>
              <p>Vous le trouverez sur votre contrat ENEDIS ou votre facture d'électricité.</p>
            </div>
            {errors.prm && <p className="text-red-500 text-sm">{errors.prm}</p>}
            
            <div className="grid grid-cols-2 gap-4 mt-6">
              <div className="text-center">
                <img 
                  src={import.meta.env.BASE_URL + "ENEDIS_CA_inf36kVA.png"}
                  alt="Guide PRM ≤36kVA" 
                  className="w-full h-32 object-cover rounded-lg border"
                />
                <p className="text-xs text-gray-600 mt-2">Installation inférieur ou égale à 36kVA</p>
              </div>
              <div className="text-center">
                <img 
                  src={import.meta.env.BASE_URL + "ENEDIS_CARDi_sup36kVA.png"}
                  alt="Guide PRM >36kVA" 
                  className="w-full h-32 object-cover rounded-lg border"
                />
                <p className="text-xs text-gray-600 mt-2">Installation supérieure à 36kVA</p>
              </div>
            </div>
          </div>
        );
      }

      const detailsSteps = {
        'producteur-particulier': 7,
        'producteur-entreprise': 7
      };
      const detailsStep = detailsSteps[`${formData.userType}-${formData.registrationType}` as keyof typeof detailsSteps];
      
      if (currentStep === detailsStep) {
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Puissance installée (kWc)
              </label>
              <Input
                type="number"
                placeholder="9.5"
                value={formData.power}
                onChange={(e) => updateFormData('power', e.target.value)}
                className="h-12"
                step="0.1"
                min="0"
              />
              {errors.power && <p className="text-red-500 text-sm">{errors.power}</p>}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tarif de vente (ct€/kWh)
              </label>
              <Input
                type="number"
                placeholder="12.5"
                value={formData.tariff}
                onChange={(e) => updateFormData('tariff', e.target.value)}
                className="h-12"
                step="0.1"
                min="0"
              />
              {errors.tariff && <p className="text-red-500 text-sm">{errors.tariff}</p>}
            </div>
            
            <div className="text-sm text-gray-600 space-y-2">
              <p><strong>Puissance :</strong> Puissance crête de votre installation en kilowatts-crête (kWc)</p>
              <p><strong>Tarif :</strong> Prix de vente de votre électricité en centimes d'euro par kilowatt-heure</p>
            </div>
          </div>
        );
      }

      // Address step for individual producers
      if (formData.registrationType === 'particulier' && currentStep === 8) {
        return (
          <div className="space-y-4">
            <Input
              type="text"
              placeholder="123 Rue de la République, 75001 Paris"
              value={formData.address}
              onChange={(e) => updateFormData('address', e.target.value)}
              className="h-12"
            />
            <div className="text-sm text-gray-600">
              <p>Saisissez l'adresse complète de votre installation de production.</p>
            </div>
            {errors.address && <p className="text-red-500 text-sm">{errors.address}</p>}
          </div>
        );
      }
    }

    return null;
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="h-[40vh] bg-gradient-to-b from-[#1D4C3C] to-[#92C55E] rounded-b-[160px] flex items-center justify-center relative">
        <div className="text-center">
          <img 
            src={import.meta.env.BASE_URL + "Fichier 1@2x 5 (1).png"}
            alt="Kinjo Logo" 
            className="w-16 h-16 mx-auto mb-4 invert"
          />
          <h1 className="text-3xl font-parkisans font-bold text-white mb-2">
            Inscription {formData.userType}
          </h1>
          <div className="flex items-center justify-center space-x-2 text-white/80">
            {stepConfig.icon}
            <span className="text-sm">{stepConfig.title}</span>
          </div>
        </div>
      </div>
      
      <div className="max-w-md mx-auto px-4 -mt-16 relative z-10">
        <Card className="p-6 bg-white rounded-2xl shadow-lg">
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">Étape {currentStep} sur {totalSteps}</span>
              <span className="text-sm text-gray-600">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          <div className="mb-6">
            <h2 className="text-xl font-semibold mb-2">{stepConfig.title}</h2>
            <p className="text-gray-600 text-sm">{stepConfig.subtitle}</p>
          </div>

          <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
            {renderStepContent()}

            {errors.general && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-red-600 text-sm">{errors.general}</p>
              </div>
            )}

            <div className="flex space-x-3">
              {currentStep > 1 && (
                <BackButton onClick={handlePrevious} />
              )}
              
              <Button
                onClick={isLastStep() ? handleRegister : handleNext}
                disabled={isLoading || isValidatingCompany || isVerifyingCode}
                className="flex-1 bg-[#92C55E] text-white rounded-xl h-12 hover:bg-[#83b150] disabled:opacity-50"
              >
                {isLoading || isValidatingCompany || isVerifyingCode ? (
                  <div className="flex items-center justify-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>
                      {isValidatingCompany ? 'Validation...' : 
                       isVerifyingCode ? 'Vérification...' : 
                       'Chargement...'}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center space-x-2">
                    <span>
                      {isPhoneStep() && !phoneVerificationSent ? 'Envoyer le code' :
                       isLastStep() ? 'Créer mon compte' : 'Continuer'}
                    </span>
                    {!isPhoneStep() || phoneVerificationSent ? <ArrowRight className="w-4 h-4" /> : null}
                  </div>
                )}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};