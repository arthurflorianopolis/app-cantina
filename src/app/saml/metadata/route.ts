import fs from "node:fs";
import { NextResponse } from "next/server";

const ENTIDADE = "https://cantina.saocarlos.ifsc.edu.br/saml/metadata";
const RETORNO = "https://cantina.saocarlos.ifsc.edu.br/api/auth/saml/acs";
const SAIDA = "https://cantina.saocarlos.ifsc.edu.br/api/auth/saml/slo";

function certificado() {
  const caminho = process.env.SAML_SP_CERT || "/data/saml/sp.crt";
  return fs
    .readFileSync(/* turbopackIgnore: true */ caminho, "utf8")
    .replace(/-----BEGIN CERTIFICATE-----/g, "")
    .replace(/-----END CERTIFICATE-----/g, "")
    .replace(/\s+/g, "");
}

export function GET() {
  let cert: string;
  try {
    cert = certificado();
  } catch {
    return new NextResponse("Metadados SAML ainda não foram gerados.", { status: 503 });
  }
  if (!cert) {
    return new NextResponse("Certificado SAML vazio.", { status: 503 });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" entityID="${ENTIDADE}">
  <md:SPSSODescriptor AuthnRequestsSigned="true" WantAssertionsSigned="true" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:KeyDescriptor use="signing">
      <ds:KeyInfo xmlns:ds="http://www.w3.org/2000/09/xmldsig#">
        <ds:X509Data>
          <ds:X509Certificate>${cert}</ds:X509Certificate>
        </ds:X509Data>
      </ds:KeyInfo>
    </md:KeyDescriptor>
    <md:KeyDescriptor use="encryption">
      <ds:KeyInfo xmlns:ds="http://www.w3.org/2000/09/xmldsig#">
        <ds:X509Data>
          <ds:X509Certificate>${cert}</ds:X509Certificate>
        </ds:X509Data>
      </ds:KeyInfo>
    </md:KeyDescriptor>
    <md:SingleLogoutService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="${SAIDA}"/>
    <md:NameIDFormat>urn:oasis:names:tc:SAML:2.0:nameid-format:transient</md:NameIDFormat>
    <md:AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="${RETORNO}" index="1" isDefault="true"/>
  </md:SPSSODescriptor>
</md:EntityDescriptor>
`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/samlmetadata+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
