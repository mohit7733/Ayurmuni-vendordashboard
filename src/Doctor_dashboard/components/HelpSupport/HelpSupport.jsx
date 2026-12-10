import React from "react";
import { Mail, Phone, BookOpen, Clock } from "lucide-react";

const faqs = [
    {
        q: "How long does doctor verification take?",
        a: "After you submit your profile, the AyurMuni team reviews it. A pending profile usually takes 12–24 hours. If it is rejected, the profile shows Rejected and the reason. Use Edit Profile to update your details and documents.",
    },
    {
        q: "How do I set my availability?",
        a: "Open Availability and add time slots for upcoming dates. Patients can book only the slots you publish.",
    },
    {
        q: "How do I reschedule or cancel an appointment?",
        a: "Open Appointments, choose the consultation, and request a reschedule with a new slot and a reason, or request cancellation with a reason. The patient is notified of the request.",
    },
    {
        q: "How do video and chat consultations work?",
        a: "Consultations are video or chat. Open the appointment to start the video call, and use Messenger to continue a conversation with the patient.",
    },
    {
        q: "Where do I see my patients?",
        a: "Patients lists people from your consultations. Open a patient to review their visit details. Patient accounts are created when they book, not from this dashboard.",
    },
    {
        q: "Why do I see Diets or Do's & Don'ts?",
        a: "Those menus appear only on dietitian accounts. Use them to manage diet plans and do's and don'ts for your patients.",
    },
];

const CONTACT = [
    {
        icon: Mail,
        title: "Email",
        value: "support@ayurmuni.in",
        href: "mailto:support@ayurmuni.in",
        meta: "Write to the AyurMuni support team",
    },
    {
        icon: Phone,
        title: "Phone",
        value: "+91 70423 76400",
        href: "tel:+917042376400",
        meta: "Mon–Sat, 9 AM – 6 PM IST",
    },
];

const HelpSupport = () => {
    return (
        <div className="px-4 py-6 sm:px-6 lg:px-8">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Help & Support</h1>
                <p className="mt-1 text-sm text-gray-500">
                    Help for verification, availability, appointments, and patients on the doctor portal.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {CONTACT.map(({ icon: Icon, title, value, href, meta }) => (
                    <a
                        key={title}
                        href={href}
                        className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 hover:shadow-md transition-shadow"
                    >
                        <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center mb-3">
                            <Icon size={20} className="text-[#0D614E]" />
                        </div>
                        <h2 className="text-base font-semibold text-gray-800">{title}</h2>
                        <p className="text-sm text-[#0D614E] mt-1">{value}</p>
                        <span className="text-xs text-gray-500 mt-2 block">{meta}</span>
                    </a>
                ))}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
                <div className="flex items-center gap-2 mb-4 pb-4 border-b border-gray-100">
                    <BookOpen size={18} className="text-[#0D614E]" />
                    <h2 className="text-lg font-semibold text-gray-800">Frequently Asked Questions</h2>
                </div>
                <div className="space-y-3">
                    {faqs.map((item) => (
                        <details key={item.q} className="group rounded-lg border border-gray-100 px-4 py-3 open:bg-gray-50">
                            <summary className="cursor-pointer text-sm font-medium text-gray-800 list-none flex justify-between items-center gap-3">
                                {item.q}
                                <span className="text-gray-400 group-open:rotate-180 transition-transform">▾</span>
                            </summary>
                            <p className="mt-2 text-sm text-gray-600 leading-relaxed">{item.a}</p>
                        </details>
                    ))}
                </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <Clock size={16} className="mt-0.5 flex-shrink-0" />
                <p>
                    If verification is pending or rejected, update your profile and documents, then contact support with your registered mobile number.
                </p>
            </div>
        </div>
    );
};

export default HelpSupport;
