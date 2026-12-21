"use client";

import { Printer } from "lucide-react";

export const PrintButton = () => <button className="btn-main" onClick={() => window.print()}><Printer className="size-5" aria-hidden="true" />Print or PDF</button>;
