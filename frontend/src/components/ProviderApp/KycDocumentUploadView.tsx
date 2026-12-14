import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Upload,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Eye,
  Trash2,
  RefreshCw,
  Loader2,
  ShieldCheck,
  User,
  Phone,
  Car,
  Bike,
  Stethoscope,
  HeartPulse,
  HandHeart,
  Siren,
  Truck,
  Activity,
  FileCheck,
  Image as ImageIcon,
  Lock,
  ChevronRight,
  Info
} from 'lucide-react';
import { Language } from '../../types';

interface KycDocumentUploadViewProps {
  language: Language;
  provider: any;
  onKycUpdated?: () => void;
}

interface DocumentSlot {
  docType: 'identity_proof' | 'address_proof' | 'profile_photo' | 'professional_cert' | 'driving_licence' | 'vehicle_rc';
  labelEn: string;
  labelTe: string;
  descriptionEn: string;
  descriptionTe: string;
  required: boolean;
  docNumberLabel?: string;
  docNumberPlaceholder?: string;
  docNumber?: string;
  file?: File | null;
  filePreview?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  serverDoc?: any | null;
}

export const KycDocumentUploadView: React.FC<KycDocumentUploadViewProps> = ({
  language,
  provider,
  onKycUpdated
}) => {
  const isTe = language === 'te';

  // Provider editable profile fields
  const [fullName, setFullName] = useState<string>(
    provider?.fullName || provider?.full_name || provider?.name || ''
  );
  const [phone, setPhone] = useState<string>(
    provider?.phone || ''
  );
  const [categoryCode, setCategoryCode] = useState<string>(
    provider?.categoryCode || provider?.category_code || 'bike'
  );
  const [qualification, setQualification] = useState<string>(
    provider?.qualification || ''
  );
  const [registrationNumber, setRegistrationNumber] = useState<string>(
    provider?.registration_number || ''
  );
  const [vehicleType, setVehicleType] = useState<string>(
    provider?.vehicle_type || provider?.vehicle || ''
  );
  const [vehicleNumber, setVehicleNumber] = useState<string>(
    provider?.vehicle_number || ''
  );
  const [serviceArea, setServiceArea] = useState<string>(
    provider?.service_area || provider?.area || 'Visakhapatnam'
  );
  const [identityDocType, setIdentityDocType] = useState<string>('aadhaar_card');
  const [addressDocType, setAddressDocType] = useState<string>('electricity_bill');

  // Document Slots State
  const [docs, setDocs] = useState<{ [key: string]: DocumentSlot }>({
    identity_proof: {
      docType: 'identity_proof',
      labelEn: 'Identity Document (Aadhaar / PAN / Voter ID)',
      labelTe: 'గుర్తింపు పత్రం (ఆధార్ / పాన్ / ఓటర్ ID)',
      descriptionEn: 'Upload clear front and back copy of your government identity proof (PDF, JPG, PNG up to 5MB)',
      descriptionTe: 'ప్రభుత్వ గుర్తింపు కార్డు కాపీని అప్‌లోడ్ చేయండి',
      required: true,
      docNumberLabel: 'ID Document Number',
      docNumberPlaceholder: 'e.g. 1234-5678-9012 or ABCDE1234F',
      docNumber: ''
    },
    address_proof: {
      docType: 'address_proof',
      labelEn: 'Address Proof',
      labelTe: 'చిరునామా ధృవీకరణ పత్రం',
      descriptionEn: 'Electricity bill, Ration card, or Rental agreement confirming Andhra Pradesh residency',
      descriptionTe: 'కరెంట్ బిల్లు లేదా రేషన్ కార్డు',
      required: false,
      docNumberLabel: 'Consumer / Document Number',
      docNumberPlaceholder: 'e.g. ELEC-2026-9901',
      docNumber: ''
    },
    profile_photo: {
      docType: 'profile_photo',
      labelEn: 'Provider Passport Photograph',
      labelTe: 'ప్రొవైడర్ పాస్‌పోర్ట్ సైజ్ ఫోటో',
      descriptionEn: 'Recent clear portrait photo on light background for your official Saarathi Captain badge',
      descriptionTe: 'సారథి బ్యాడ్జ్ కోసం మీ తాజా పాస్‌పోర్ట్ ఫోటో',
      required: true,
      docNumberLabel: 'Photo Caption / Note',
      docNumberPlaceholder: 'e.g. Recent Photo',
      docNumber: ''
    },
    professional_cert: {
      docType: 'professional_cert',
      labelEn: 'Professional Qualification / Council Registration',
      labelTe: 'వృత్తి విద్యా అర్హత / కౌన్సిల్ రిజిస్ట్రేషన్ సర్టిఫికేట్',
      descriptionEn: 'MBBS Degree, Nursing Registration, Physiotherapy Degree or Red Cross First Aid Certificate',
      descriptionTe: 'మెడికల్ లేదా నర్సింగ్ కౌన్సిల్ సర్టిఫికేట్',
      required: ['doctor_visit', 'nurse_visit', 'physio', 'volunteer_help'].includes(categoryCode),
      docNumberLabel: 'Council / Certification Number',
      docNumberPlaceholder: 'e.g. APMC/Reg/2012/84920',
      docNumber: provider?.registration_number || ''
    },
    driving_licence: {
      docType: 'driving_licence',
      labelEn: 'Driving Licence (Transport & Ambulance Providers)',
      labelTe: 'డ్రైవింగ్ లైసెన్స్ (రవాణా & అంబులెన్స్)',
      descriptionEn: 'Valid commercial or transport driving licence with passenger transport badge where applicable',
      descriptionTe: 'చెల్లుబాటు అయ్యే డ్రైవింగ్ లైసెన్స్ కాపీ',
      required: ['bike', 'auto', 'cab', 'ambulance', 'medicine_delivery'].includes(categoryCode),
      docNumberLabel: 'Driving Licence Number',
      docNumberPlaceholder: 'e.g. AP31 201900341',
      docNumber: ''
    },
    vehicle_rc: {
      docType: 'vehicle_rc',
      labelEn: 'Vehicle RC & Fitness Certificate',
      labelTe: 'వాహనం రిజిస్ట్రేషన్ సర్టిఫికేట్ (RC)',
      descriptionEn: 'Vehicle Registration Certificate (RC) and insurance copy for mobility and emergency transport',
      descriptionTe: 'వాహనం RC మరియు బీమా కాపీ',
      required: ['bike', 'auto', 'cab', 'ambulance', 'medicine_delivery'].includes(categoryCode),
      docNumberLabel: 'Vehicle Registration Plate Number',
      docNumberPlaceholder: 'e.g. AP 31 BJ 4421',
      docNumber: provider?.vehicle_number || ''
    }
  });

  // Upload state
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ url: string; mimeType: string; name: string } | null>(null);
  const [existingDocuments, setExistingDocuments] = useState<any[]>([]);

  // Load existing uploaded documents from server
  const loadKycStatus = async () => {
    try {
      const pId = provider?.id || 'prov-1';
      const token = localStorage.getItem('saarathi_provider_token');
      const res = await fetch(`/api/provider/kyc/status?providerId=${pId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setExistingDocuments(data.documents || []);

        // Map existing documents into slots
        if (data.documents && data.documents.length > 0) {
          setDocs(prev => {
            const next = { ...prev };
            for (const doc of data.documents) {
              if (next[doc.doc_type]) {
                next[doc.doc_type] = {
                  ...next[doc.doc_type],
                  docNumber: doc.doc_number || next[doc.doc_type].docNumber,
                  fileName: doc.file_name || `${doc.doc_type}.pdf`,
                  fileSize: doc.file_size || 1024,
                  mimeType: doc.mime_type || 'application/pdf',
                  serverDoc: doc
                };
              }
            }
            return next;
          });
        }
      }
    } catch (e) {
      console.error('Error fetching KYC status:', e);
    }
  };

  useEffect(() => {
    loadKycStatus();
  }, [provider?.id]);

  // Handle local file selection
  const handleFileSelect = (slotKey: string, file: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    // Validate File Type
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    const hasValidMime = allowedTypes.includes(file.type.toLowerCase());
    const hasValidExt = Boolean(file.name.match(/\.(pdf|jpe?g|png)$/i));

    if (!hasValidMime && !hasValidExt) {
      setErrorMessage(
        isTe
          ? 'ఫైల్ రకం సపోర్ట్ చేయబడలేదు. దయచేసి కేవలం PDF, JPG, JPEG, లేదా PNG ఫైల్‌లను మాత్రమే ఎంచుకోండి.'
          : 'File type not supported. Please select only PDF, JPG, JPEG, or PNG files.'
      );
      return;
    }

    // Validate File Size (Max 5MB)
    const maxSizeBytes = 5 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setErrorMessage(
        isTe
          ? `ఫైల్ పరిమాణం 5MB కంటే ఎక్కువ ఉంది (${(file.size / (1024 * 1024)).toFixed(1)}MB). దయచేసి 5MB కంటే తక్కువ ఉన్న ఫైల్‌ను అప్‌లోడ్ చేయండి.`
          : `File size exceeded (${(file.size / (1024 * 1024)).toFixed(1)}MB). Maximum allowed file size is 5MB.`
      );
      return;
    }

    // Read preview
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setDocs(prev => ({
        ...prev,
        [slotKey]: {
          ...prev[slotKey],
          file,
          filePreview: dataUrl,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg')
        }
      }));
    };
    reader.readAsDataURL(file);
  };

  // Remove selected document
  const handleRemoveDocument = (slotKey: string) => {
    setDocs(prev => ({
      ...prev,
      [slotKey]: {
        ...prev[slotKey],
        file: null,
        filePreview: null,
        fileName: null,
        fileSize: null,
        mimeType: null,
        serverDoc: null
      }
    }));
  };

  // Submit all selected documents to backend
  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    // Verify required slots
    const missingRequired: string[] = [];
    Object.values(docs).forEach(slot => {
      if (slot.required && !slot.file && !slot.serverDoc) {
        missingRequired.push(isTe ? slot.labelTe : slot.labelEn);
      }
    });

    if (missingRequired.length > 0) {
      setErrorMessage(
        isTe
          ? `దయచేసి క్రింది తప్పనిసరి పత్రాలను అప్‌లోడ్ చేయండి: ${missingRequired.join(', ')}`
          : `Please upload the required documents: ${missingRequired.join(', ')}`
      );
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(15);
      setUploadStatus('Uploading...');

      // Prepare documents array with base64 payload
      const documentsPayload: any[] = [];
      for (const [key, slot] of Object.entries(docs)) {
        if (slot.filePreview) {
          documentsPayload.push({
            docType: slot.docType,
            docNumber: slot.docNumber || '',
            fileName: slot.fileName,
            fileSize: slot.fileSize,
            mimeType: slot.mimeType,
            fileData: slot.filePreview
          });
        } else if (slot.serverDoc) {
          documentsPayload.push({
            docType: slot.docType,
            docNumber: slot.docNumber || slot.serverDoc.doc_number,
            fileUrl: slot.serverDoc.doc_url,
            fileName: slot.serverDoc.file_name,
            mimeType: slot.serverDoc.mime_type
          });
        }
      }

      setUploadProgress(45);

      const pId = provider?.id || 'prov-1';
      const token = localStorage.getItem('saarathi_provider_token');

      const res = await fetch('/api/provider/kyc/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          providerId: pId,
          fullName,
          phone,
          categoryCode,
          qualification,
          registrationNumber,
          vehicleType,
          vehicleNumber,
          serviceArea,
          documents: documentsPayload
        })
      });

      setUploadProgress(90);
      const data = await res.json();

      if (res.ok) {
        setUploadProgress(100);
        setUploadStatus('Upload successful.');
        setSuccessMessage(
          isTe
            ? 'KYC పత్రాలు విజయవంతంగా సమర్పించబడ్డాయి! అడ్మిన్ పరిశీలన తర్వాత మీ ఖాతా ధృవీకరించబడుతుంది.'
            : 'KYC documents submitted successfully! Your application is now in Verification Pending status.'
        );
        loadKycStatus();
        if (onKycUpdated) onKycUpdated();
      } else {
        setUploadStatus('Upload failed.');
        setErrorMessage(data.error || 'KYC submission failed. Please try again.');
      }
    } catch (err: any) {
      setUploadStatus('Upload failed.');
      setErrorMessage('Network connection error while uploading documents.');
    } finally {
      setIsUploading(false);
    }
  };

  const verificationStatus = (provider?.verification_status || provider?.status || 'pending').toLowerCase();
  const rejectionReason = existingDocuments.find(d => d.rejection_reason)?.rejection_reason || null;

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-md p-5 sm:p-7 space-y-6">
      {/* Top Header & Status Indicator */}
      <div className="flex items-start justify-between flex-wrap gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-black text-slate-900 uppercase">
              {isTe ? 'అధికారిక KYC మరియు లైసెన్స్ అప్‌లోడ్' : 'Official Partner KYC & Credentials Vault'}
            </h3>
            {verificationStatus === 'verified' ? (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black uppercase flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                {isTe ? 'ధృవీకరించబడింది' : 'Verification Approved'}
              </span>
            ) : verificationStatus === 'rejected' ? (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-black uppercase flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                {isTe ? 'తిరస్కరించబడింది' : 'Verification Rejected'}
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-black uppercase flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                {isTe ? 'ధృవీకరణ పెండింగ్‌లో ఉంది' : 'Verification Pending'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isTe
              ? 'ఆంధ్రప్రదేశ్ రవాణా & వైద్య నిబంధనల ప్రకారం మీ లైసెన్స్ మరియు గుర్తింపు పత్రాలను సమర్పించండి.'
              : 'Submit official government identity proofs, professional medical/nursing council certifications, and commercial driving licences.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadKycStatus}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition-all"
          title="Refresh KYC Status"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{isTe ? 'రిఫ్రెష్' : 'Refresh'}</span>
        </button>
      </div>

      {/* Rejection Alert Banner if applicable */}
      {verificationStatus === 'rejected' && rejectionReason && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 space-y-1">
          <div className="flex items-center gap-2 font-black text-xs text-rose-800">
            <XCircle className="w-4 h-4 text-rose-600" />
            <span>{isTe ? 'అడ్మిన్ తిరస్కరణ కారణం:' : 'Administrative Rejection Reason:'}</span>
          </div>
          <p className="text-xs text-rose-900 font-medium pl-6">{rejectionReason}</p>
          <p className="text-[11px] text-rose-700 pl-6">
            {isTe ? 'దయచేసి సరైన పత్రాలను తిరిగి అప్‌లోడ్ చేసి సమర్పించండి.' : 'Please correct the issues indicated above, replace the invalid files, and resubmit.'}
          </p>
        </div>
      )}

      {/* Upload Feedback Messages */}
      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Main Upload Form */}
      <form onSubmit={handleSubmitKyc} className="space-y-6">
        {/* Section 1: Provider Profile & Identification Data */}
        <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200 space-y-3">
          <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <User className="w-4 h-4 text-[#087F72]" />
            <span>{isTe ? '1. భాగస్వామి వివరాలు' : '1. Partner Information'}</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {isTe ? 'పూర్తి పేరు' : 'Full Name *'}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#087F72]"
                required
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {isTe ? 'రిజిస్టర్డ్ మొబైల్' : 'Registered Mobile Number'}
              </label>
              <input
                type="text"
                value={phone}
                disabled
                className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-500 font-mono cursor-not-allowed"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {isTe ? 'సేవ విభాగం' : 'Provider Category'}
              </label>
              <select
                value={categoryCode}
                onChange={e => setCategoryCode(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#087F72]"
              >
                <option value="bike">Bike Taxi Captain</option>
                <option value="auto">Auto Rickshaw Captain</option>
                <option value="cab">Comfort Cab Driver</option>
                <option value="ambulance">Ambulance Emergency Support</option>
                <option value="doctor_visit">Doctor (Home Visits)</option>
                <option value="nurse_visit">Registered Nurse</option>
                <option value="physio">Physiotherapist</option>
                <option value="elderly_care">Elderly Care Companion</option>
                <option value="volunteer_help">First Aid Volunteer / Helper</option>
                <option value="medicine_delivery">Medicine Delivery Partner</option>
                <option value="blood_connect">Blood Connect Volunteer</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Required Documents Upload Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <FileCheck className="w-4 h-4 text-[#087F72]" />
              <span>{isTe ? '2. అవసరమైన పత్రాల అప్‌లోడ్ (PDF, JPG, PNG - గరిష్టం 5MB)' : '2. Required Verification Documents (PDF, JPG, PNG - Max 5MB)'}</span>
            </h4>
            <span className="text-[10px] text-slate-400 font-semibold">Select from device</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(docs).map(([slotKey, slot]) => {
              const fileInputRef = useRef<HTMLInputElement>(null);
              const isSelected = Boolean(slot.file || slot.serverDoc);
              const docStatus = slot.serverDoc?.status || 'pending';

              return (
                <div
                  key={slotKey}
                  className={`rounded-2xl p-4 border transition-all flex flex-col justify-between space-y-3 ${
                    isSelected
                      ? docStatus === 'verified'
                        ? 'bg-emerald-50/40 border-emerald-300'
                        : docStatus === 'rejected'
                        ? 'bg-rose-50/40 border-rose-300'
                        : 'bg-teal-50/40 border-teal-300'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-2">
                    {/* Header of Slot */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h5 className="font-bold text-xs text-slate-900">
                            {isTe ? slot.labelTe : slot.labelEn}
                          </h5>
                          {slot.required && (
                            <span className="text-rose-500 font-black text-xs" title="Mandatory">*</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 leading-tight mt-0.5">
                          {isTe ? slot.descriptionTe : slot.descriptionEn}
                        </p>
                      </div>

                      {/* Status Badge */}
                      {slot.serverDoc && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase flex items-center gap-1 ${
                          docStatus === 'verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : docStatus === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {docStatus === 'verified' ? '✓ Verified' : docStatus === 'rejected' ? '✗ Rejected' : '⏳ Pending'}
                        </span>
                      )}
                    </div>

                    {/* Document Number Input */}
                    {slot.docNumberLabel && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                          {slot.docNumberLabel}
                        </label>
                        <input
                          type="text"
                          value={slot.docNumber || ''}
                          onChange={e => {
                            const val = e.target.value;
                            setDocs(prev => ({
                              ...prev,
                              [slotKey]: { ...prev[slotKey], docNumber: val }
                            }));
                          }}
                          placeholder={slot.docNumberPlaceholder}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:border-[#087F72]"
                        />
                      </div>
                    )}

                    {/* Document Preview Box if file is chosen or exists on server */}
                    {isSelected ? (
                      <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {slot.mimeType?.includes('image') || slot.file?.type?.includes('image') ? (
                            slot.filePreview ? (
                              <img
                                src={slot.filePreview}
                                alt="Document preview"
                                className="w-10 h-10 object-cover rounded-lg border border-slate-200 flex-shrink-0 cursor-pointer"
                                onClick={() => setPreviewDoc({ url: slot.filePreview!, mimeType: slot.mimeType || 'image/jpeg', name: slot.fileName || 'image' })}
                              />
                            ) : (
                              <ImageIcon className="w-8 h-8 text-teal-600 flex-shrink-0" />
                            )
                          ) : (
                            <FileText className="w-8 h-8 text-rose-500 flex-shrink-0" />
                          )}

                          <div className="min-w-0">
                            <span className="font-bold text-xs text-slate-800 block truncate">
                              {slot.fileName || `${slot.docType}.pdf`}
                            </span>
                            <span className="text-[10px] text-slate-400 block font-mono">
                              {slot.fileSize ? `${(slot.fileSize / 1024).toFixed(0)} KB` : 'Verified Record'} • {slot.mimeType || 'PDF Document'}
                            </span>
                          </div>
                        </div>

                        {/* Actions: View & Remove */}
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {slot.filePreview && (
                            <button
                              type="button"
                              onClick={() => setPreviewDoc({ url: slot.filePreview!, mimeType: slot.mimeType || 'application/pdf', name: slot.fileName || 'Preview' })}
                              className="p-1.5 rounded-lg text-slate-600 hover:text-teal-700 hover:bg-slate-100"
                              title="Preview Document"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveDocument(slotKey)}
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                            title="Remove Document"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Empty upload zone */
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="p-4 border-2 border-dashed border-slate-300 rounded-xl bg-white hover:bg-teal-50/50 hover:border-teal-400 cursor-pointer text-center space-y-1 transition-all"
                      >
                        <Upload className="w-5 h-5 text-slate-400 mx-auto" />
                        <span className="text-xs font-bold text-teal-700 block">
                          {isTe ? 'పత్రం ఎంచుకోండి' : 'Click to Upload Document'}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          PDF, JPG, JPEG, PNG (Max 5MB)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Hidden native file input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf"
                    onChange={e => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileSelect(slotKey, e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />

                  {/* Replace Button if document already chosen */}
                  {isSelected && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-bold text-teal-700 hover:text-teal-800 flex items-center gap-1 self-start pt-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{isTe ? 'పత్రం మార్చండి' : 'Replace File'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 3: Professional & Vehicle Supplementary Fields */}
        <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200 space-y-3">
          <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Car className="w-4 h-4 text-[#087F72]" />
            <span>{isTe ? '3. వాహనం & అర్హత సమాచారం' : '3. Supplementary Credentials'}</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {isTe ? 'విద్యార్హత / లైసెన్స్ రకం' : 'Qualification / Licence Title'}
              </label>
              <input
                type="text"
                value={qualification}
                onChange={e => setQualification(e.target.value)}
                placeholder="e.g. Commercial DL / MBBS / B.Sc Nursing"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#087F72]"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {isTe ? 'వాహనం నంబర్' : 'Vehicle Plate Number (For Mobility/Ambulance)'}
              </label>
              <input
                type="text"
                value={vehicleNumber}
                onChange={e => setVehicleNumber(e.target.value.toUpperCase())}
                placeholder="e.g. AP 31 BJ 4421"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono uppercase focus:outline-none focus:border-[#087F72]"
              />
            </div>
          </div>
        </div>

        {/* Upload Progress Bar if active */}
        {isUploading && (
          <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-teal-900">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                <span>{uploadStatus || 'Uploading...'}</span>
              </span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 bg-teal-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#087F72] transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Submit Actions */}
        <div className="flex items-center justify-between pt-2 flex-wrap gap-3">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Info className="w-4 h-4 text-teal-600 flex-shrink-0" />
            <span>
              {isTe
                ? 'పత్రాలు సమర్పించిన తర్వాత సారథి అడ్మిన్ టీమ్ 24 గంటలలోపు పరిశీలిస్తుంది.'
                : 'All documents are stored privately in our secure vault and reviewed by the administrative compliance desk.'}
            </span>
          </div>

          <button
            type="submit"
            disabled={isUploading}
            className="px-6 py-3 rounded-xl bg-[#087F72] hover:bg-[#066358] disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-teal-900/20 flex items-center gap-2 transition-all"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isTe ? 'సమర్పిస్తోంది...' : 'Uploading & Submitting...'}</span>
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                <span>{isTe ? 'ధృవీకరణ కొరకు పత్రాలను సమర్పించండి' : 'Submit Documents for Verification'}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Document Viewer Modal for Previews */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="text-sm font-bold text-slate-900">{previewDoc.name}</h4>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-auto flex items-center justify-center p-2 bg-slate-50 rounded-2xl">
              {previewDoc.mimeType.includes('image') ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.name}
                  className="max-h-[60vh] max-w-full object-contain rounded-xl shadow"
                />
              ) : (
                <div className="p-8 text-center space-y-3">
                  <FileText className="w-16 h-16 text-rose-500 mx-auto" />
                  <p className="text-xs font-bold text-slate-700">PDF Document Preview</p>
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold shadow"
                  >
                    Open PDF in New Window
                  </a>
                </div>
              )}
            </div>

            <div className="text-right">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-xs font-bold text-slate-800"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

