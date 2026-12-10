import React from "react";
import { Mail, Phone, BookOpen, Clock } from "lucide-react";
import DashboardPageShell from "../../components/shared/DashboardPageShell";

const faqs = [
    {
        q: "How long does vendor verification take?",
        a: "After you submit your business profile and documents, review usually takes 12–24 hours. A rejected profile shows Rejected, and a suspended profile shows Suspended. Edit Profile stays available so you can correct the details.",
    },
    {
        q: "Why is my product variant pending approval?",
        a: "New and updated variants stay pending until an AyurMuni admin approves them. You can track the status on the product, and a notification is sent when it changes.",
    },
    {
        q: "How do I update stock?",
        a: "Open Stock Management to change quantities for approved variants. You can also set quantity while creating or editing a product variant.",
    },
    {
        q: "How do I see orders and customers?",
        a: "Open Orders to see line items, payment, and status. Switch to Customers on the same page to see people who bought from you.",
    },
    {
        q: "Where are ratings, and what is still closed?",
        a: "Ratings shows product reviews. Finance and Coupons are marked Soon and are not open on this portal yet.",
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

export default function VendorHelpSupport() {
    return (
        <DashboardPageShell
            title="Help &"
            accent="Support"
            subtitle="Help for verification, products, stock, and orders on the vendor portal."
        >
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
                        <h3 className="text-base font-semibold text-gray-800">{title}</h3>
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
                    If verification is pending, rejected, or suspended, keep your profile and documents updated, then contact support with your registered mobile number.
                </p>
            </div>
        </DashboardPageShell>
    );
}
