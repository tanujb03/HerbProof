# Hindi and Marathi strings to review

Written by Claude for P50–P54 (SDD §16.5: field-role screens). Codes, units, numbers and botanical names stay in English.
Change `reviewed: no` to `reviewed: yes` (or fix the string in `hi.json` / `mr.json`) as you check them.
Namespaces not listed here fall back to English at runtime.

## Hindi (`hi.json`, 588 strings)

### app

- `app.name` — HerbProof // reviewed: no

### siteType

- `siteType.CULTIVATED` — खेती की गई // reviewed: no
- `siteType.WILD` — जंगल से संग्रहित // reviewed: no

### errors

- `errors.E_STORAGE_FULL` — फ़ाइल स्टोरेज अभी भरा है। मौजूदा फ़ाइलें सुरक्षित हैं; नए अपलोड रुके हुए हैं। // reviewed: no
- `errors.E_ORG_QUOTA` — आपके संगठन ने अपना {limitMb} MB फ़ाइल स्टोरेज इस्तेमाल कर लिया है। और अपलोड करने के लिए पुरानी फ़ाइलें बदलें या हटाएँ। // reviewed: no
- `errors.E_SANDBOX_RESETTING` — सैंडबॉक्स रीसेट हो रहा है। कुछ ही सेकंड में वापस आएगा। // reviewed: no
- `errors.E_VALIDATION` — कुछ फ़ील्ड ठीक करने हैं। // reviewed: no
- `errors.E_UNAUTHENTICATED` — जारी रखने के लिए साइन इन करें। // reviewed: no
- `errors.E_FORBIDDEN` — आपको यह करने की अनुमति नहीं है। // reviewed: no
- `errors.E_NOT_FOUND` — नहीं मिला। // reviewed: no
- `errors.E_CONFLICT_VERSION` — किसी और ने यह रिकॉर्ड बदल दिया है। पेज फिर से लोड करके कोशिश करें। // reviewed: no
- `errors.E_IDEMPOTENCY_MISMATCH` — यह फ़ॉर्म अलग मानों के साथ पहले ही भेजा जा चुका है। पेज फिर से लोड करके कोशिश करें। // reviewed: no
- `errors.E_QTY_EXCEEDS_AVAILABLE` — मात्रा उपलब्ध मात्रा से अधिक है। // reviewed: no
- `errors.E_MASS_BALANCE` — इनपुट, आउटपुट और हानियों के जोड़ के बिल्कुल बराबर होने चाहिए। // reviewed: no
- `errors.E_LOT_NOT_USABLE` — इस लॉट का अभी की स्थिति में इस्तेमाल नहीं हो सकता। // reviewed: no
- `errors.E_NOT_HOLDER` — यह केवल वही संगठन कर सकता है जिसके पास यह लॉट है। // reviewed: no
- `errors.E_PARTNER_REQUIRED` — उस संगठन के साथ सक्रिय साझेदारी चाहिए। // reviewed: no
- `errors.E_SPEC_NOT_APPROVED` — यह विनिर्देश संस्करण स्वीकृत नहीं है। // reviewed: no
- `errors.E_SOD_SIGNER_IS_SUBMITTER` — यह परिणाम सेट आपने जमा किया है, इसलिए कोई दूसरा हस्ताक्षरकर्ता इस पर हस्ताक्षर करेगा। // reviewed: no
- `errors.E_SOD_CREATOR_DECIDES` — जिसने यह लॉट बनाया या जमा किया, वह इसका निर्णय नहीं ले सकता। // reviewed: no
- `errors.E_DISPOSITION_SUM` — आवंटन का जोड़ समीक्षाधीन मात्रा के बराबर होना चाहिए। // reviewed: no
- `errors.E_RESERVED_HUMAN_ONLY` — यह केवल कोई व्यक्ति कर सकता है। Copilot इसे आपके लिए तैयार कर सकता है। // reviewed: no
- `errors.E_CONFIRMATION_REQUIRED` — इसके लिए आपकी पुष्टि चाहिए। // reviewed: no
- `errors.E_CONFIRMATION_INVALID` — पुष्टि की समय-सीमा खत्म हो गई। फिर से पुष्टि करें। // reviewed: no
- `errors.E_RATE_LIMITED` — बहुत सारे अनुरोध। थोड़ा रुककर फिर कोशिश करें। // reviewed: no
- `errors.E_COPILOT_QUOTA` — Copilot का आज का मुफ़्त कोटा खत्म हो गया। बाकी सब काम करता है। // reviewed: no
- `errors.E_ALREADY_EXISTS` — यह पहले से मौजूद है। // reviewed: no
- `errors.E_LAST_ADMIN` — संगठन में कम से कम एक सक्रिय एडमिन होना चाहिए। // reviewed: no
- `errors.E_INVITE_EXPIRED` — इस आमंत्रण की समय-सीमा खत्म हो गई। नया आमंत्रण माँगें। // reviewed: no
- `errors.E_INVITE_USED` — यह आमंत्रण पहले ही इस्तेमाल हो चुका है। // reviewed: no
- `errors.E_INVITE_EMAIL_MISMATCH` — यह आमंत्रण किसी दूसरे ईमेल पते पर भेजा गया था। // reviewed: no
- `errors.E_INTERNAL` — हमारी ओर से कुछ गड़बड़ हो गई। // reviewed: no
- `errors.E_NETWORK` — HerbProof तक नहीं पहुँच पा रहे। अपना कनेक्शन जाँचें और फिर कोशिश करें। // reviewed: no

### theme

- `theme.label` — थीम // reviewed: no
- `theme.pill.light` — लाइट · डार्क पर जाएँ // reviewed: no
- `theme.pill.dark` — डार्क · लाइट पर जाएँ // reviewed: no
- `theme.switchTo.light` — लाइट थीम पर जाएँ // reviewed: no
- `theme.switchTo.dark` — डार्क थीम पर जाएँ // reviewed: no
- `theme.option.light` — लाइट // reviewed: no
- `theme.option.dark` — डार्क // reviewed: no
- `theme.option.system` — सिस्टम // reviewed: no

### common

- `common.close` — बंद करें // reviewed: no

### status

- `status.lot.DRAFT` — मसौदा // reviewed: no
- `status.lot.ACTIVE` — सक्रिय // reviewed: no
- `status.lot.IN_TRANSIT` — रास्ते में // reviewed: no
- `status.lot.DEPLETED` — समाप्त // reviewed: no
- `status.lot.QUARANTINED` — क्वारंटीन में // reviewed: no
- `status.lot.REJECTED` — अस्वीकृत // reviewed: no
- `status.transfer.DISPATCHED` — रास्ते में // reviewed: no
- `status.transfer.RECEIVED` — प्राप्त // reviewed: no
- `status.transfer.RECEIVED_WITH_DISCREPANCY` — अंतर के साथ प्राप्त // reviewed: no
- `status.transfer.CANCELLED` — रद्द // reviewed: no
- `status.order.REQUESTED` — अनुरोधित // reviewed: no
- `status.order.ACCEPTED` — स्वीकृत // reviewed: no
- `status.order.REJECTED` — अस्वीकृत // reviewed: no
- `status.order.IN_PROGRESS` — जारी // reviewed: no
- `status.order.SUBMITTED` — जमा // reviewed: no
- `status.order.SIGNED` — हस्ताक्षरित // reviewed: no
- `status.order.CANCELLED` — रद्द // reviewed: no
- `status.result.DRAFT` — मसौदा // reviewed: no
- `status.result.SUBMITTED` — जमा // reviewed: no
- `status.result.RETURNED` — लौटाया गया // reviewed: no
- `status.result.SIGNED` — हस्ताक्षरित // reviewed: no
- `status.result.SUPERSEDED` — प्रतिस्थापित // reviewed: no
- `status.review.OPEN` — खुला // reviewed: no
- `status.review.DECIDED` — निर्णीत // reviewed: no
- `status.review.CANCELLED` — रद्द // reviewed: no
- `status.verdict.CONFORMING` — अनुरूप // reviewed: no
- `status.verdict.NON_CONFORMING` — अननुरूप // reviewed: no
- `status.verdict.MISSING` — अनुपलब्ध // reviewed: no
- `status.verdict.NOT_TESTED` — परीक्षण नहीं हुआ // reviewed: no
- `status.verdict.INCONCLUSIVE` — अनिर्णायक // reviewed: no
- `status.verdict.REPORTED` — दर्ज // reviewed: no
- `status.verdict.PASS` — पास // reviewed: no
- `status.verdict.FAIL` — फेल // reviewed: no
- `status.verdict.INCOMPLETE` — अधूरा // reviewed: no
- `status.alert.UNDER_INVESTIGATION` — जाँच जारी // reviewed: no
- `status.alert.RECALLED` — वापस मंगाया गया // reviewed: no

### evidence

- `evidence.DECLARED` — घोषित // reviewed: no
- `evidence.LAB_SIGNED` — लैब-हस्ताक्षरित // reviewed: no
- `evidence.QA_DECIDED` — QA-निर्णीत // reviewed: no
- `evidence.SYNTHETIC` — कृत्रिम // reviewed: no

### chip

- `chip.recalled` — वापस मंगाया // reviewed: no
- `chip.investigation` — जाँच जारी // reviewed: no

### qty

- `qty.unit.kg` — kg // reviewed: no
- `qty.unit.q` — q // reviewed: no
- `qty.unitSwitch` — इकाई // reviewed: no
- `qty.helper` — = {grams} g // reviewed: no
- `qty.tooManyDecimals` — {unit} में अधिकतम {max} दशमलव। // reviewed: no
- `qty.negative` — मात्रा ऋणात्मक नहीं हो सकती। // reviewed: no
- `qty.invalid` — संख्या लिखें, जैसे 120.5 // reviewed: no

### massBalance

- `massBalance.in` — इनपुट // reviewed: no
- `massBalance.outLoss` — आउटपुट + हानि // reviewed: no
- `massBalance.balanced` — संतुलित // reviewed: no
- `massBalance.under` — कम {kg} kg // reviewed: no
- `massBalance.over` — अधिक {kg} kg // reviewed: no
- `massBalance.label` — द्रव्यमान संतुलन // reviewed: no

### disposition

- `disposition.ACCEPT` — स्वीकार // reviewed: no
- `disposition.QUARANTINE` — क्वारंटीन // reviewed: no
- `disposition.REJECT` — अस्वीकार // reviewed: no
- `disposition.underReview` — समीक्षाधीन // reviewed: no
- `disposition.remaining` — शेष // reviewed: no
- `disposition.reason` — कारण // reviewed: no
- `disposition.reasonHint` — कम से कम 10 अक्षर। // reviewed: no
- `disposition.decide` — निर्णय लें // reviewed: no

### evalTable

- `evalTable.parameter` — मानक // reviewed: no
- `evalTable.result` — परिणाम // reviewed: no
- `evalTable.limit` — सीमा // reviewed: no
- `evalTable.verdict` — निर्णय // reviewed: no
- `evalTable.rule` — नियम // reviewed: no
- `evalTable.pinned` — Spec v{version} · {code} पर तय // reviewed: no
- `evalTable.spec` — Spec v{version} // reviewed: no
- `evalTable.caption` — विनिर्देश मूल्यांकन // reviewed: no

### timeline

- `timeline.showChanges` — बदलाव दिखाएँ // reviewed: no
- `timeline.hideChanges` — बदलाव छिपाएँ // reviewed: no
- `timeline.viaCopilot` — COPILOT द्वारा // reviewed: no
- `timeline.before` — पहले // reviewed: no
- `timeline.after` — बाद में // reviewed: no

### dataTable

- `dataTable.loadMore` — और दिखाएँ // reviewed: no
- `dataTable.showing` — {total} में से {count} // reviewed: no
- `dataTable.showingMore` — {count}+ में से {count} // reviewed: no

### lineage

- `lineage.label` — वंशावली ग्राफ़ // reviewed: no
- `lineage.direction` — दिशा // reviewed: no
- `lineage.UP` — ऊपर की ओर // reviewed: no
- `lineage.DOWN` — नीचे की ओर // reviewed: no
- `lineage.BOTH` — दोनों // reviewed: no
- `lineage.zoomIn` — ज़ूम इन // reviewed: no
- `lineage.zoomOut` — ज़ूम आउट // reviewed: no
- `lineage.fit` — पूरा दिखाएँ // reviewed: no
- `lineage.minimap` — सार नक्शा // reviewed: no
- `lineage.summary` — लॉट सारांश // reviewed: no
- `lineage.holder` — धारक // reviewed: no
- `lineage.quantity` — मात्रा // reviewed: no
- `lineage.material` — सामग्री // reviewed: no
- `lineage.share` — फ़ोकस में हिस्सा // reviewed: no
- `lineage.openLot` — लॉट खोलें // reviewed: no
- `lineage.focus` — फ़ोकस लॉट // reviewed: no
- `lineage.notOwn` — दूसरे संगठन के पास // reviewed: no

### shell

- `shell.skipToContent` — सीधे सामग्री पर जाएँ // reviewed: no
- `shell.nav.label` — मुख्य नेविगेशन // reviewed: no
- `shell.nav.groups.field` — खेत में // reviewed: no
- `shell.nav.groups.lab` — लैब में // reviewed: no
- `shell.nav.groups.quality` — गुणवत्ता // reviewed: no
- `shell.nav.groups.records` — रिकॉर्ड // reviewed: no
- `shell.nav.items.mywork` — मेरा काम // reviewed: no
- `shell.nav.items.lots` — लॉट // reviewed: no
- `shell.nav.items.operations` — प्रक्रियाएँ // reviewed: no
- `shell.nav.items.transfers` — स्थानांतरण // reviewed: no
- `shell.nav.items.samples` — नमूने // reviewed: no
- `shell.nav.items.sites` — स्थल // reviewed: no
- `shell.nav.items.labOrders` — लैब ऑर्डर // reviewed: no
- `shell.nav.items.signoff` — हस्ताक्षर // reviewed: no
- `shell.nav.items.qaReviews` — QA समीक्षाएँ // reviewed: no
- `shell.nav.items.trace` — ट्रेस // reviewed: no
- `shell.nav.items.specs` — विनिर्देश // reviewed: no
- `shell.nav.items.catalog` — कैटलॉग // reviewed: no
- `shell.nav.items.copilotLog` — Copilot लॉग // reviewed: no
- `shell.nav.items.audit` — ऑडिट // reviewed: no
- `shell.nav.items.notifications` — सूचनाएँ // reviewed: no
- `shell.nav.items.settings` — सेटिंग्स // reviewed: no
- `shell.nav.items.help` — मदद // reviewed: no
- `shell.nav.items.more` — और // reviewed: no
- `shell.nav.collapse` — साइडबार छोटा करें // reviewed: no
- `shell.nav.expand` — साइडबार बड़ा करें // reviewed: no
- `shell.nav.openMenu` — मेनू खोलें // reviewed: no
- `shell.nav.closeMenu` — मेनू बंद करें // reviewed: no
- `shell.org.switcher` — संगठन बदलें // reviewed: no
- `shell.org.create` — संगठन बनाएँ // reviewed: no
- `shell.org.sandbox` — सैंडबॉक्स संगठन // reviewed: no
- `shell.org.current` — मौजूदा संगठन // reviewed: no
- `shell.orgKind.COLLECTOR` — संग्राहक // reviewed: no
- `shell.orgKind.PROCESSOR` — प्रोसेसर // reviewed: no
- `shell.orgKind.LAB` — लैब // reviewed: no
- `shell.orgKind.MANUFACTURER` — निर्माता // reviewed: no
- `shell.role.ORG_ADMIN` — एडमिन // reviewed: no
- `shell.role.COLLECTOR` — संग्राहक // reviewed: no
- `shell.role.PROCESSOR` — प्रोसेसर // reviewed: no
- `shell.role.LAB_TECH` — लैब तकनीशियन // reviewed: no
- `shell.role.LAB_SIGNATORY` — लैब हस्ताक्षरकर्ता // reviewed: no
- `shell.role.QA_MANAGER` — QA प्रबंधक // reviewed: no
- `shell.search.trigger` — लॉट, ऑर्डर खोजें… // reviewed: no
- `shell.search.label` — खोजें // reviewed: no
- `shell.language.label` — भाषा // reviewed: no
- `shell.language.en` — EN // reviewed: no
- `shell.language.hi` — हि // reviewed: no
- `shell.language.mr` — म // reviewed: no
- `shell.language.enName` — English // reviewed: no
- `shell.language.hiName` — हिन्दी // reviewed: no
- `shell.language.mrName` — मराठी // reviewed: no
- `shell.notifications.label` — सूचनाएँ // reviewed: no
- `shell.notifications.unread` — अपठित सूचनाएँ // reviewed: no
- `shell.notifications.viewAll` — सभी देखें // reviewed: no
- `shell.notifications.empty` — कोई नई सूचना नहीं। // reviewed: no
- `shell.account.menu` — खाता मेनू // reviewed: no
- `shell.account.profile` — प्रोफ़ाइल // reviewed: no
- `shell.account.theme` — थीम // reviewed: no
- `shell.account.switchRole` — भूमिका बदलें // reviewed: no
- `shell.account.signOut` — साइन आउट // reviewed: no
- `shell.sandbox.chip` — सैंडबॉक्स · कृत्रिम डेटा // reviewed: no
- `shell.sandbox.ribbon` — सैंडबॉक्स · आप {org} में <b>{role}</b> हैं · कृत्रिम डेटा // reviewed: no
- `shell.sandbox.switchRole` — भूमिका बदलें // reviewed: no
- `shell.sandbox.reset` — रीसेट // reviewed: no
- `shell.sandbox.resetConfirm` — सैंडबॉक्स रीसेट करें? इसमें मौजूद सभी लोग कहानी की शुरुआत पर लौट जाएँगे। // reviewed: no
- `shell.sandbox.resetting` — सैंडबॉक्स रीसेट हो रहा है… // reviewed: no
- `shell.breadcrumb` — पथ // reviewed: no
- `shell.copilot` — Copilot // reviewed: no
- `shell.shortcuts.title` — कीबोर्ड शॉर्टकट // reviewed: no
- `shell.shortcuts.palette` — कमांड पैलेट खोलें // reviewed: no
- `shell.shortcuts.copilot` — Copilot पर जाएँ // reviewed: no
- `shell.shortcuts.lots` — लॉट पर जाएँ // reviewed: no
- `shell.shortcuts.mywork` — मेरा काम पर जाएँ // reviewed: no
- `shell.shortcuts.trace` — ट्रेस पर जाएँ // reviewed: no
- `shell.shortcuts.help` — कीबोर्ड शॉर्टकट दिखाएँ // reviewed: no
- `shell.shortcuts.sidebar` — साइडबार छोटा या बड़ा करें // reviewed: no
- `shell.palette.title` — कमांड पैलेट // reviewed: no
- `shell.palette.description` — लॉट, ऑर्डर, समीक्षाएँ और काम खोजें // reviewed: no
- `shell.palette.placeholder` — लॉट, ऑर्डर, काम खोजें… // reviewed: no
- `shell.palette.empty` — कोई परिणाम नहीं। // reviewed: no
- `shell.palette.searching` — खोज रहे हैं… // reviewed: no
- `shell.palette.groups.lots` — लॉट // reviewed: no
- `shell.palette.groups.orders` — ऑर्डर // reviewed: no
- `shell.palette.groups.reviews` — समीक्षाएँ // reviewed: no
- `shell.palette.groups.actions` — काम // reviewed: no
- `shell.palette.groups.navigate` — यहाँ जाएँ // reviewed: no
- `shell.page.moreActions` — और विकल्प // reviewed: no

### mywork

- `mywork.kicker` — मेरा काम // reviewed: no
- `mywork.greeting.morning` — सुप्रभात, {name} // reviewed: no
- `mywork.greeting.afternoon` — नमस्ते, {name} // reviewed: no
- `mywork.greeting.evening` — शुभ संध्या, {name} // reviewed: no
- `mywork.summary` — {count, plural, =0 {आज आपके लिए कोई काम नहीं है।} other {आज {n} काम आपका इंतज़ार कर रहे हैं।}} // reviewed: no
- `mywork.viewAll` — सभी देखें → // reviewed: no
- `mywork.readouts` — आपकी कतार // reviewed: no
- `mywork.sections.draft_lots` — जमा करने के लिए ड्राफ़्ट लॉट // reviewed: no
- `mywork.sections.incoming_transfers` — प्राप्त करने के लिए आने वाले स्थानांतरण // reviewed: no
- `mywork.sections.recently_submitted` — हाल ही में जमा किए गए // reviewed: no
- `mywork.sections.lots_ready_to_process` — प्रोसेस के लिए तैयार लॉट // reviewed: no
- `mywork.sections.samples_to_send` — भेजने के लिए नमूने // reviewed: no
- `mywork.sections.orders_awaiting_lab` — लैब की प्रतीक्षा में टेस्ट ऑर्डर // reviewed: no
- `mywork.sections.lab_new_orders` — स्वीकार करने के लिए नए टेस्ट ऑर्डर // reviewed: no
- `mywork.sections.lab_in_progress` — जारी // reviewed: no
- `mywork.sections.lab_returned_to_me` — मुझे लौटाए गए // reviewed: no
- `mywork.sections.awaiting_my_signature` — मेरे हस्ताक्षर की प्रतीक्षा में // reviewed: no
- `mywork.sections.amendments_in_progress` — जारी संशोधन // reviewed: no
- `mywork.sections.qa_reviews_open` — खुली QA समीक्षाएँ // reviewed: no
- `mywork.sections.signed_results_without_review` — बिना समीक्षा के हस्ताक्षरित परिणाम // reviewed: no
- `mywork.sections.open_investigations` — खुली जाँचें // reviewed: no
- `mywork.sections.affected_own_stock` — प्रभावित — अपना स्टॉक // reviewed: no
- `mywork.sections.quarantined_lots` — क्वारंटीन लॉट // reviewed: no
- `mywork.sections.pending_invites` — लंबित आमंत्रण // reviewed: no
- `mywork.sections.partner_requests` — साझेदारी अनुरोध // reviewed: no
- `mywork.sections.specs_in_draft` — ड्राफ़्ट में विनिर्देश // reviewed: no
- `mywork.banner.text` — <b>{code} की जाँच चल रही है।</b> {org} ने {date} को जाँच शुरू की। ट्रेस देखें। // reviewed: no
- `mywork.banner.action` — ट्रेस खोलें → // reviewed: no
- `mywork.empty.title` — अभी आपके लिए कोई काम नहीं है। // reviewed: no
- `mywork.empty.recordHarvest` — फ़सल दर्ज करें // reviewed: no
- `mywork.empty.viewOrders` — सभी ऑर्डर देखें // reviewed: no

### lots

- `lots.part.ROOT` — जड़ // reviewed: no
- `lots.part.RHIZOME` — प्रकंद // reviewed: no
- `lots.part.LEAF` — पत्ता // reviewed: no
- `lots.part.BARK` — छाल // reviewed: no
- `lots.part.STEM` — तना // reviewed: no
- `lots.part.FLOWER` — फूल // reviewed: no
- `lots.part.FRUIT` — फल // reviewed: no
- `lots.part.SEED` — बीज // reviewed: no
- `lots.part.WHOLE_PLANT` — पूरा पौधा // reviewed: no
- `lots.part.OTHER` — अन्य // reviewed: no
- `lots.form.FRESH` — ताज़ा // reviewed: no
- `lots.form.DRIED_WHOLE` — सूखा, साबुत // reviewed: no
- `lots.form.CUT` — कटा हुआ // reviewed: no
- `lots.form.POWDER` — चूर्ण // reviewed: no
- `lots.form.OTHER` — अन्य // reviewed: no
- `lots.origin.SOURCE` — स्रोत · {site} // reviewed: no
- `lots.origin.DERIVED` — {count, plural, other {व्युत्पन्न · {n} इनपुट}} // reviewed: no
- `lots.list.title` — लॉट // reviewed: no
- `lots.list.description` — आपके संगठन के पास जो कुछ है या रहा है। // reviewed: no
- `lots.list.new` — नया लॉट // reviewed: no
- `lots.list.exportCsv` — CSV निर्यात करें // reviewed: no
- `lots.list.search` — कोड, सामग्री या स्थल // reviewed: no
- `lots.list.filters.status` — स्थिति // reviewed: no
- `lots.list.filters.material` — सामग्री // reviewed: no
- `lots.list.filters.site` — स्थल // reviewed: no
- `lots.list.filters.investigation` — जाँच जारी // reviewed: no
- `lots.list.filters.recalled` — वापस मंगाए गए // reviewed: no
- `lots.list.filters.clearAll` — सब हटाएँ // reviewed: no
- `lots.list.filters.remove` — फ़िल्टर हटाएँ: {label} // reviewed: no
- `lots.list.columns.code` — कोड // reviewed: no
- `lots.list.columns.material` — सामग्री // reviewed: no
- `lots.list.columns.quantity` — मात्रा // reviewed: no
- `lots.list.columns.status` — स्थिति // reviewed: no
- `lots.list.columns.holder` — धारक // reviewed: no
- `lots.list.columns.origin` — उत्पत्ति // reviewed: no
- `lots.list.columns.updated` — अपडेट // reviewed: no
- `lots.list.you` — आप // reviewed: no
- `lots.list.select` — {code} चुनें // reviewed: no
- `lots.list.selectAll` — सभी चुनें // reviewed: no
- `lots.list.bulk.selected` — {n} चुने गए // reviewed: no
- `lots.list.bulk.merge` — चुने हुए मिलाएँ // reviewed: no
- `lots.list.bulk.requestTest` — टेस्ट का अनुरोध करें // reviewed: no
- `lots.list.bulk.mergeRule` — मिलाने के लिए एक ही सामग्री के दो या अधिक सक्रिय लॉट चुनें। // reviewed: no
- `lots.list.empty.title` — अभी कोई लॉट नहीं। अपनी पहली फ़सल दर्ज करें। // reviewed: no
- `lots.list.empty.action` — नया लॉट // reviewed: no
- `lots.list.emptyFiltered.title` — इन फ़िल्टर से कोई लॉट मेल नहीं खाता। // reviewed: no
- `lots.list.emptyFiltered.action` — फ़िल्टर हटाएँ // reviewed: no
- `lots.create.titleNew` — नया लॉट // reviewed: no
- `lots.create.titleEdit` — ड्राफ़्ट संपादित करें // reviewed: no
- `lots.create.sections.what` — क्या // reviewed: no
- `lots.create.sections.howMuch` — कितना // reviewed: no
- `lots.create.sections.whereWhen` — कहाँ और कब // reviewed: no
- `lots.create.sections.evidence` — प्रमाण // reviewed: no
- `lots.create.sections.notes` — टिप्पणियाँ // reviewed: no
- `lots.create.fields.material` — सामग्री // reviewed: no
- `lots.create.fields.plantPart` — पौधे का भाग // reviewed: no
- `lots.create.fields.form` — रूप // reviewed: no
- `lots.create.fields.cultivation` — खेती // reviewed: no
- `lots.create.fields.quantity` — मात्रा // reviewed: no
- `lots.create.fields.packageCount` — पैकेज की संख्या // reviewed: no
- `lots.create.fields.packageType` — पैकेज का प्रकार // reviewed: no
- `lots.create.fields.site` — स्थल // reviewed: no
- `lots.create.fields.collectionDate` — संग्रह की तारीख // reviewed: no
- `lots.create.fields.collectors` — संग्राहकों के नाम // reviewed: no
- `lots.create.fields.notes` — टिप्पणियाँ // reviewed: no
- `lots.create.materialPlaceholder` — सामान्य या वानस्पतिक नाम से खोजें // reviewed: no
- `lots.create.recentlyUsed` — हाल में इस्तेमाल किए गए // reviewed: no
- `lots.create.cultivation.WILD` — जंगल से संग्रहित // reviewed: no
- `lots.create.cultivation.CULTIVATED` — खेती से // reviewed: no
- `lots.create.packageType.BAG` — थैला // reviewed: no
- `lots.create.packageType.SACK` — बोरा // reviewed: no
- `lots.create.packageType.DRUM` — ड्रम // reviewed: no
- `lots.create.packageType.BOX` — डिब्बा // reviewed: no
- `lots.create.optional` — वैकल्पिक // reviewed: no
- `lots.create.addSite` — स्थल जोड़ें // reviewed: no
- `lots.create.collectorsHint` — महिला संग्राहकों को श्रेय देने के लिए दर्ज किया जाता है // reviewed: no
- `lots.create.futureDate` — संग्रह की तारीख भविष्य की नहीं हो सकती। // reviewed: no
- `lots.create.dropzone` — फ़ोटो या PDF यहाँ छोड़ें, या चुनें // reviewed: no
- `lots.create.dropzoneLimits` — हर फ़ाइल 5 MB तक · JPEG, PNG, WebP, PDF // reviewed: no
- `lots.create.removeFile` — {name} हटाएँ // reviewed: no
- `lots.create.notesCounter` — {used} / {max} // reviewed: no
- `lots.create.preview.label` — लेबल पूर्वावलोकन // reviewed: no
- `lots.create.preview.codePending` — जमा करने पर कोड मिलेगा // reviewed: no
- `lots.create.preview.requirements` — जमा करने के लिए // reviewed: no
- `lots.create.preview.reqMaterial` — सामग्री // reviewed: no
- `lots.create.preview.reqQuantity` — मात्रा > 0 // reviewed: no
- `lots.create.preview.reqSite` — स्थल // reviewed: no
- `lots.create.preview.reqDate` — तारीख // reviewed: no
- `lots.create.autosave.saved` — सहेजा गया · {time} // reviewed: no
- `lots.create.autosave.saving` — सहेजा जा रहा है… // reviewed: no
- `lots.create.autosave.failed` — सहेजा नहीं गया · फिर कोशिश करें // reviewed: no
- `lots.create.discard` — ड्राफ़्ट हटाएँ // reviewed: no
- `lots.create.discardConfirm.title` — यह ड्राफ़्ट हटाएँ? // reviewed: no
- `lots.create.discardConfirm.body` — ड्राफ़्ट मिटा दिया जाएगा। कुछ भी जमा नहीं हुआ था। // reviewed: no
- `lots.create.discardConfirm.confirm` — ड्राफ़्ट हटाएँ // reviewed: no
- `lots.create.discardConfirm.cancel` — संपादन जारी रखें // reviewed: no
- `lots.create.saveClose` — सहेजें और बंद करें // reviewed: no
- `lots.create.submit` — लॉट जमा करें // reviewed: no
- `lots.create.submitDialog.title` — यह लॉट जमा करें? // reviewed: no
- `lots.create.submitDialog.warning` — जमा करने के बाद मात्रा केवल प्रक्रियाओं से ही बदल सकती है। // reviewed: no
- `lots.create.submitDialog.back` — वापस // reviewed: no
- `lots.create.submitDialog.confirm` — जमा करें // reviewed: no
- `lots.create.submitted` — {code} जमा हो गया। // reviewed: no
- `lots.create.errorSummary` — जमा करने से पहले इन्हें ठीक करें: // reviewed: no
- `lots.detail.actions.trace` — ट्रेस // reviewed: no
- `lots.detail.actions.requestTest` — टेस्ट का अनुरोध करें // reviewed: no
- `lots.detail.actions.publishPassport` — पासपोर्ट प्रकाशित करें // reviewed: no
- `lots.detail.actions.more` — और विकल्प // reviewed: no
- `lots.detail.actions.recall` — वापस मंगाएँ // reviewed: no
- `lots.detail.actions.amend` — घोषणा में संशोधन करें // reviewed: no
- `lots.detail.actions.copyLink` — लिंक कॉपी करें // reviewed: no
- `lots.detail.actions.linkCopied` — लिंक कॉपी हो गया। // reviewed: no
- `lots.detail.disposition.accepted` — स्वीकृत {qty} // reviewed: no
- `lots.detail.disposition.quarantined` — क्वारंटीन {qty} // reviewed: no
- `lots.detail.disposition.rejected` — अस्वीकृत {qty} // reviewed: no
- `lots.detail.banner.investigation` — जाँच खुली है। {org} ने {date} को {reason} के बाद शुरू की। {orgs, plural, other {{m} संगठनों}} के {lots, plural, other {{n} लॉट}} चिह्नित किए गए। // reviewed: no
- `lots.detail.banner.openTrace` — ट्रेस खोलें → // reviewed: no
- `lots.detail.banner.recalled` — {org} ने {date} को वापस मंगाया // reviewed: no
- `lots.detail.banner.you` — आप // reviewed: no
- `lots.detail.readouts.onHand` — हाथ में // reviewed: no
- `lots.detail.readouts.received` — प्राप्त // reviewed: no
- `lots.detail.readouts.declared` — घोषित // reviewed: no
- `lots.detail.readouts.damaged` — रास्ते में क्षतिग्रस्त // reviewed: no
- `lots.detail.readouts.sampled` — नमूना लिया // reviewed: no
- `lots.detail.readouts.origin` — उत्पत्ति // reviewed: no
- `lots.detail.tabs.overview` — सारांश // reviewed: no
- `lots.detail.tabs.lineage` — वंशावली // reviewed: no
- `lots.detail.tabs.custody` — अभिरक्षा // reviewed: no
- `lots.detail.tabs.lab` — लैब // reviewed: no
- `lots.detail.tabs.qa` — QA // reviewed: no
- `lots.detail.tabs.evidence` — प्रमाण // reviewed: no
- `lots.detail.tabs.history` — इतिहास // reviewed: no
- `lots.detail.tabs.withCount` — {label} ({n}) // reviewed: no
- `lots.detail.openGraph` — पूरा ग्राफ़ खोलें → // reviewed: no
- `lots.detail.share` — इस लॉट का ≈ {share}% हिस्सा {holder} से आया // reviewed: no
- `lots.detail.historyCard` — इतिहास // reviewed: no
- `lots.detail.custody.columns.transfer` — स्थानांतरण // reviewed: no
- `lots.detail.custody.columns.route` — कहाँ से → कहाँ // reviewed: no
- `lots.detail.custody.columns.quantity` — मात्रा // reviewed: no
- `lots.detail.custody.columns.status` — स्थिति // reviewed: no
- `lots.detail.custody.columns.dates` — तारीखें // reviewed: no
- `lots.detail.custody.holders` — धारकों का इतिहास // reviewed: no
- `lots.detail.lab.pinned` — Spec v{version} तय // reviewed: no
- `lots.detail.lab.latest` — नवीनतम परिणाम सेट // reviewed: no
- `lots.detail.lab.none` — इस लॉट के लिए अभी कोई टेस्ट ऑर्डर नहीं। // reviewed: no
- `lots.detail.qa.columns.decision` — निर्णय // reviewed: no
- `lots.detail.qa.columns.allocation` — आवंटन // reviewed: no
- `lots.detail.qa.columns.reason` — कारण // reviewed: no
- `lots.detail.qa.columns.decider` — निर्णय लेने वाले // reviewed: no
- `lots.detail.qa.none` — इस लॉट की अभी कोई QA समीक्षा नहीं। // reviewed: no
- `lots.detail.evidence.uploaded` — {name} ने अपलोड किया · {date} // reviewed: no
- `lots.detail.evidence.supersede` — नए संस्करण से बदलें // reviewed: no
- `lots.detail.evidence.none` — कोई फ़ाइल नहीं जोड़ी गई। // reviewed: no
- `lots.detail.partnerView` — केवल देखने के लिए: खुली जाँच के लिए आपके साथ साझा किया गया। // reviewed: no

### ops

- `ops.titles.merge` — लॉट मिलाएँ // reviewed: no
- `ops.titles.split` — लॉट बाँटें // reviewed: no
- `ops.titles.process` — प्रोसेस करें // reviewed: no
- `ops.shared.picker` — लॉट चुनें // reviewed: no
- `ops.shared.pickerEmpty` — कोई उपयोगी लॉट नहीं। केवल आपके संगठन के पास मौजूद सक्रिय लॉट इस्तेमाल हो सकते हैं। // reviewed: no
- `ops.shared.remove` — हटाएँ // reviewed: no
- `ops.shared.imbalance` — इनपुट और आउटपुट में {kg} kg का अंतर है। इसे हानि के रूप में दर्ज करें या मात्राएँ ठीक करें। // reviewed: no
- `ops.shared.created` — {code} बन गया // reviewed: no
- `ops.merge.inputs` — इनपुट // reviewed: no
- `ops.merge.addInput` — लॉट जोड़ें // reviewed: no
- `ops.merge.sameMaterial` — केवल एक ही सामग्री के लॉट मिलाए जा सकते हैं। // reviewed: no
- `ops.merge.wholeOnly` — केवल पूरे लॉट। // reviewed: no
- `ops.merge.output` — आउटपुट {code} · {qty} // reviewed: no
- `ops.merge.submit` — {count, plural, other {{n} लॉट मिलाएँ}} // reviewed: no
- `ops.split.parent` — मूल लॉट // reviewed: no
- `ops.split.outputs` — आउटपुट // reviewed: no
- `ops.split.addOutput` — + आउटपुट जोड़ें // reviewed: no
- `ops.split.outputLabel` — आउटपुट {n} // reviewed: no
- `ops.split.remainder` — मूल लॉट में रहेगा // reviewed: no
- `ops.split.maxOutputs` — अधिकतम 10 आउटपुट। // reviewed: no
- `ops.split.submit` — {count, plural, other {{n} लॉट में बाँटें}} // reviewed: no
- `ops.process.steps` — चरण // reviewed: no
- `ops.process.step.CLEAN` — सफ़ाई // reviewed: no
- `ops.process.step.SORT` — छँटाई // reviewed: no
- `ops.process.step.DRY` — सुखाना // reviewed: no
- `ops.process.step.CUT` — काटना // reviewed: no
- `ops.process.step.GRIND` — पीसना // reviewed: no
- `ops.process.step.SIEVE` — छानना // reviewed: no
- `ops.process.step.BLEND` — मिश्रण // reviewed: no
- `ops.process.step.PACK` — पैकिंग // reviewed: no
- `ops.process.outputForm` — आउटपुट का रूप // reviewed: no
- `ops.process.output` — आउटपुट // reviewed: no
- `ops.process.losses` — हानियाँ // reviewed: no
- `ops.process.addLoss` — + हानि जोड़ें // reviewed: no
- `ops.process.lossNote` — टिप्पणी // reviewed: no
- `ops.process.yield` — उपज // reviewed: no
- `ops.process.lossCategory.MOISTURE` — नमी // reviewed: no
- `ops.process.lossCategory.FOREIGN_MATTER` — बाहरी पदार्थ // reviewed: no
- `ops.process.lossCategory.DUST` — धूल // reviewed: no
- `ops.process.lossCategory.SPILLAGE` — छलकना // reviewed: no
- `ops.process.lossCategory.TRANSIT_DAMAGE` — रास्ते में क्षति // reviewed: no
- `ops.process.lossCategory.TRANSIT_SHORTAGE` — रास्ते में कमी // reviewed: no
- `ops.process.lossCategory.OTHER` — अन्य // reviewed: no
- `ops.process.submit` — प्रोसेस करें // reviewed: no

### transfers

- `transfers.list.title` — स्थानांतरण // reviewed: no
- `transfers.list.description` — आपके संगठन और उसके साझेदारों के बीच आ-जा रहे लॉट। // reviewed: no
- `transfers.list.tabs.incoming` — आने वाले // reviewed: no
- `transfers.list.tabs.outgoing` — जाने वाले // reviewed: no
- `transfers.list.columns.transfer` — स्थानांतरण // reviewed: no
- `transfers.list.columns.lot` — लॉट // reviewed: no
- `transfers.list.columns.direction` — दिशा // reviewed: no
- `transfers.list.columns.quantity` — मात्रा // reviewed: no
- `transfers.list.columns.status` — स्थिति // reviewed: no
- `transfers.list.columns.date` — तारीख // reviewed: no
- `transfers.list.direction.IN` — आने वाला // reviewed: no
- `transfers.list.direction.OUT` — जाने वाला // reviewed: no
- `transfers.list.dispatch` — लॉट भेजें // reviewed: no
- `transfers.list.empty.incoming` — आपकी ओर अभी कुछ नहीं आ रहा। // reviewed: no
- `transfers.list.empty.outgoing` — आपने अभी तक कोई लॉट नहीं भेजा। // reviewed: no
- `transfers.dispatch.title` — लॉट भेजें // reviewed: no
- `transfers.dispatch.lot` — लॉट // reviewed: no
- `transfers.dispatch.partner` — साझेदार को // reviewed: no
- `transfers.dispatch.partnerEmpty` — अभी कोई सक्रिय साझेदार नहीं। एडमिन सेटिंग्स में साझेदार जोड़ सकते हैं। // reviewed: no
- `transfers.dispatch.wholeLot` — केवल पूरा लॉट भेजा जा सकता है। // reviewed: no
- `transfers.dispatch.readback` — {code} का {qty} {org} को भेजें? // reviewed: no
- `transfers.dispatch.back` — वापस // reviewed: no
- `transfers.dispatch.confirm` — भेजें // reviewed: no
- `transfers.dispatch.dispatched` — {code} भेज दिया गया। // reviewed: no
- `transfers.receive.title` — प्राप्त करें // reviewed: no
- `transfers.receive.readouts.lot` — लॉट // reviewed: no
- `transfers.receive.readouts.from` — कहाँ से // reviewed: no
- `transfers.receive.readouts.dispatched` — भेजा गया // reviewed: no
- `transfers.receive.good` — अच्छी हालत में प्राप्त // reviewed: no
- `transfers.receive.damaged` — क्षतिग्रस्त // reviewed: no
- `transfers.receive.shortage` — कमी // reviewed: no
- `transfers.receive.note` — अंतर की टिप्पणी // reviewed: no
- `transfers.receive.noteRequired` — क्षति या कमी का वर्णन करें। // reviewed: no
- `transfers.receive.rule` — प्राप्त + क्षतिग्रस्त ≤ भेजा गया। // reviewed: no
- `transfers.receive.cancel` — रद्द करें // reviewed: no
- `transfers.receive.receive` — प्राप्त करें // reviewed: no
- `transfers.receive.receiveDiscrepancy` — अंतर के साथ प्राप्त करें // reviewed: no
- `transfers.receive.received` — {code} प्राप्त हो गया। // reviewed: no
- `transfers.cancel.action` — स्थानांतरण रद्द करें // reviewed: no
- `transfers.cancel.confirm` — यह स्थानांतरण रद्द करें? लॉट आपके पास ही रहेगा। // reviewed: no
- `transfers.cancel.cancelled` — स्थानांतरण रद्द हो गया। // reviewed: no

### passport

- `passport.band.title` — लॉट पासपोर्ट // reviewed: no
- `passport.band.synthetic` — कृत्रिम डेटा // reviewed: no
- `passport.band.line` — धारक {holder} · जारीकर्ता {issuer} · प्रकाशित {date} // reviewed: no
- `passport.band.qr` — इस पासपोर्ट का QR कोड // reviewed: no
- `passport.banner.investigation` — जाँच जारी // reviewed: no
- `passport.banner.investigationBody` — एक संबंधित लॉट पर जाँच खुली है। रिकॉर्ड बदल सकते हैं। // reviewed: no
- `passport.banner.recalled` — वापस मंगाया गया // reviewed: no
- `passport.banner.recalledBody` — यह लॉट {date} को वापस मंगाया गया। // reviewed: no
- `passport.banner.verified` — सत्यापित रिकॉर्ड // reviewed: no
- `passport.banner.verifiedBody` — हस्ताक्षरित लैब परिणाम और QA निर्णय दर्ज हैं। // reviewed: no
- `passport.origin.title` — उत्पत्ति // reviewed: no
- `passport.origin.region` — {district}, {state} // reviewed: no
- `passport.origin.wild` — जंगल से संग्रहित // reviewed: no
- `passport.origin.cultivated` — खेती से // reviewed: no
- `passport.origin.collectorLots` — {count, plural, other {{n} संग्राहक लॉट}} // reviewed: no
- `passport.process.title` — प्रक्रिया // reviewed: no
- `passport.process.none` — कोई प्रक्रिया दर्ज नहीं। // reviewed: no
- `passport.tests.title` — परीक्षण // reviewed: no
- `passport.tests.group` — मानक समूह // reviewed: no
- `passport.tests.result` — परिणाम // reviewed: no
- `passport.tests.evidence` — प्रमाण // reviewed: no
- `passport.tests.none` — अभी कोई हस्ताक्षरित परीक्षण नहीं। // reviewed: no
- `passport.disclaimer` — यह पासपोर्ट ऊपर नामित संगठनों द्वारा दर्ज रिकॉर्ड दिखाता है। HerbProof सामग्री का परीक्षण नहीं करता। सैंडबॉक्स में दिखाई गई सीमाएँ डेमो मान हैं, आधिकारिक फार्माकोपिया सीमाएँ नहीं। यह चिकित्सीय सलाह नहीं है। // reviewed: no
- `passport.actions.about` — HerbProof क्या है? // reviewed: no
- `passport.actions.copy` — लिंक कॉपी करें // reviewed: no
- `passport.actions.copied` — लिंक कॉपी हो गया। // reviewed: no
- `passport.revoked` — यह पासपोर्ट अब प्रकाशित नहीं है। // reviewed: no

### copilot

- `copilot.bar.label` — Copilot // reviewed: no
- `copilot.bar.placeholder` — HerbProof से पूछें, या बताएँ आपने क्या किया… // reviewed: no
- `copilot.bar.shortcut` — ⌘J // reviewed: no
- `copilot.bar.expand` — पूरा दृश्य खोलें // reviewed: no
- `copilot.bar.collapse` — बार पर लौटें // reviewed: no
- `copilot.bar.orb` — बोलने के लिए दबाकर रखें // reviewed: no
- `copilot.bar.send` — भेजें // reviewed: no
- `copilot.state.listening` — सुन रहा है // reviewed: no
- `copilot.state.onDevice` — {language} · डिवाइस पर // reviewed: no
- `copilot.state.step` — चरण {current} / {total} // reviewed: no
- `copilot.state.stop` — रोकें · Esc // reviewed: no
- `copilot.state.speed.label` — गति // reviewed: no
- `copilot.state.speed.x1` — 1× // reviewed: no
- `copilot.state.speed.x2` — 2× // reviewed: no
- `copilot.state.speed.instant` — ⚡तुरंत // reviewed: no
- `copilot.state.waiting` — <b>{action}</b> पर क्लिक करने के लिए तैयार… // reviewed: no
- `copilot.state.confirmClick` — क्लिक की पुष्टि करें // reviewed: no
- `copilot.state.reserved` — मैंने {code} के लिए {screen} भर दिया है; {action} आपको करना है; मैं इसे नहीं दबाऊँगा। // reviewed: no
- `copilot.state.showMe` — मुझे दिखाएँ // reviewed: no
- `copilot.state.done` — {code} · {steps} चरण · {duration} // reviewed: no
- `copilot.state.undoDraft` — ड्राफ़्ट पूर्ववत करें // reviewed: no
- `copilot.state.openRecord` — रिकॉर्ड खोलें // reviewed: no
- `copilot.state.tookOver` — चरण {n} पर रोका गया। आपके बदलाव बने रहेंगे। फिर शुरू करने के लिए “continue” कहें। // reviewed: no
- `copilot.state.continue` — जारी रखें // reviewed: no
- `copilot.state.quota` — {time} IST तक रुका हुआ (फ़्री टियर)। बाकी सब काम करता है। // reviewed: no
- `copilot.cursor.typing` — Copilot · लिख रहा है // reviewed: no
- `copilot.cursor.clicking` — Copilot · क्लिक कर रहा है // reviewed: no
- `copilot.cursor.reading` — Copilot · पढ़ रहा है // reviewed: no
- `copilot.runCard.working` — COPILOT काम कर रहा है · {current} / {total} // reviewed: no
- `copilot.runCard.takeOver` — कमान सँभालें // reviewed: no
- `copilot.runCard.hint` — कमान सँभालने के लिए फ़ॉर्म में कहीं भी क्लिक करें। आपकी पुष्टि के बिना कुछ भी जमा नहीं होगा। // reviewed: no
- `copilot.confirm.title` — “{action}” पर क्लिक करें? // reviewed: no
- `copilot.confirm.stop` — रोकें // reviewed: no
- `copilot.confirm.edit` — संपादित करें // reviewed: no
- `copilot.confirm.confirm` — क्लिक की पुष्टि करें // reviewed: no
- `copilot.confirm.reserved` — आरक्षित // reviewed: no
- `copilot.full.title` — Copilot // reviewed: no
- `copilot.full.thread` — बातचीत // reviewed: no
- `copilot.full.suggestions` — सुझाव // reviewed: no
- `copilot.full.suggest.today` — आज मेरे लिए क्या काम है // reviewed: no
- `copilot.full.suggest.trace` — इस लॉट को ट्रेस करें // reviewed: no
- `copilot.full.suggest.explain` — यह परिणाम समझाएँ // reviewed: no
- `copilot.inControl` — अब नियंत्रण आपके पास है // reviewed: no
- `copilot.notPermitted` — इसके लिए {role} भूमिका चाहिए, जो इस संगठन में आपके पास नहीं है। // reviewed: no
- `copilot.failed` — यह नहीं हो पाया: {reason} // reviewed: no

### states

- `states.loading` — लोड हो रहा है… // reviewed: no
- `states.cold.title` — सर्वर जगाया जा रहा है। फ़्री टियर, लगभग एक मिनट। इंतज़ार सार्थक है। // reviewed: no
- `states.cold.timer` — सर्वर जाग रहा है · {time} // reviewed: no
- `states.cold.ready` — सर्वर जाग गया। // reviewed: no
- `states.error.title` — कुछ गड़बड़ हो गई। // reviewed: no
- `states.error.body` — फिर कोशिश करें। अगर बार-बार हो, तो हमें त्रुटि कोड भेजें। // reviewed: no
- `states.error.code` — त्रुटि कोड // reviewed: no
- `states.error.retry` — फिर कोशिश करें // reviewed: no
- `states.error.copy` — त्रुटि कोड कॉपी करें // reviewed: no
- `states.error.copied` — त्रुटि कोड कॉपी हो गया। // reviewed: no
- `states.forbidden.title` — आपको इसकी अनुमति नहीं है। // reviewed: no
- `states.forbidden.body` — यह किसी दूसरे संगठन का है, या आपकी भूमिका इसे नहीं खोल सकती। // reviewed: no
- `states.forbidden.action` — मेरा काम पर जाएँ // reviewed: no
- `states.notFound.title` — यह नमूना कहीं भटक गया। // reviewed: no
- `states.notFound.body` — यह पेज या रिकॉर्ड मौजूद नहीं है, या आपके साथ साझा नहीं है। // reviewed: no
- `states.notFound.home` — मेरा काम पर जाएँ // reviewed: no
- `states.notFound.back` — वापस जाएँ // reviewed: no
- `states.notFound.site` — साइट पर लौटें // reviewed: no
- `states.gravity` — गुरुत्वाकर्षण ठीक काम कर रहा है // reviewed: no
- `states.offline.title` — आप ऑफ़लाइन हैं। बदलाव इंतज़ार करेंगे। // reviewed: no
- `states.offline.back` — फिर से ऑनलाइन। // reviewed: no

## Marathi (`mr.json`, 588 strings)

### app

- `app.name` — HerbProof // reviewed: no

### siteType

- `siteType.CULTIVATED` — लागवड केलेले // reviewed: no
- `siteType.WILD` — जंगलातून गोळा केलेले // reviewed: no

### errors

- `errors.E_STORAGE_FULL` — फाइल स्टोरेज सध्या भरले आहे. असलेल्या फाइल सुरक्षित आहेत; नवीन अपलोड थांबले आहेत. // reviewed: no
- `errors.E_ORG_QUOTA` — तुमच्या संस्थेने तिचे {limitMb} MB फाइल स्टोरेज वापरले आहे. आणखी अपलोड करण्यासाठी जुन्या फाइल बदला किंवा काढा. // reviewed: no
- `errors.E_SANDBOX_RESETTING` — सँडबॉक्स रीसेट होत आहे. काही सेकंदांत परत येईल. // reviewed: no
- `errors.E_VALIDATION` — काही फील्ड दुरुस्त करायची आहेत. // reviewed: no
- `errors.E_UNAUTHENTICATED` — पुढे जाण्यासाठी साइन इन करा. // reviewed: no
- `errors.E_FORBIDDEN` — तुम्हाला हे करण्याची परवानगी नाही. // reviewed: no
- `errors.E_NOT_FOUND` — सापडले नाही. // reviewed: no
- `errors.E_CONFLICT_VERSION` — दुसऱ्या कोणीतरी ही नोंद बदलली आहे. पान पुन्हा लोड करून प्रयत्न करा. // reviewed: no
- `errors.E_IDEMPOTENCY_MISMATCH` — हा फॉर्म वेगळ्या मूल्यांसह आधीच पाठवला गेला आहे. पान पुन्हा लोड करून प्रयत्न करा. // reviewed: no
- `errors.E_QTY_EXCEEDS_AVAILABLE` — प्रमाण उपलब्ध प्रमाणापेक्षा जास्त आहे. // reviewed: no
- `errors.E_MASS_BALANCE` — इनपुट हे आउटपुट आणि घट यांच्या बेरजेइतकेच असले पाहिजे. // reviewed: no
- `errors.E_LOT_NOT_USABLE` — सध्याच्या स्थितीत हा लॉट वापरता येत नाही. // reviewed: no
- `errors.E_NOT_HOLDER` — हे फक्त हा लॉट ज्या संस्थेकडे आहे तीच करू शकते. // reviewed: no
- `errors.E_PARTNER_REQUIRED` — त्या संस्थेशी सक्रिय भागीदारी आवश्यक आहे. // reviewed: no
- `errors.E_SPEC_NOT_APPROVED` — ही विनिर्देश आवृत्ती मंजूर नाही. // reviewed: no
- `errors.E_SOD_SIGNER_IS_SUBMITTER` — हा निकाल संच तुम्ही सादर केला आहे, त्यामुळे दुसरा स्वाक्षरीकर्ता त्यावर स्वाक्षरी करेल. // reviewed: no
- `errors.E_SOD_CREATOR_DECIDES` — ज्यांनी हा लॉट तयार किंवा सादर केला, ते त्याचा निर्णय घेऊ शकत नाहीत. // reviewed: no
- `errors.E_DISPOSITION_SUM` — वाटपाची बेरीज पुनरावलोकनाधीन प्रमाणाइतकी असली पाहिजे. // reviewed: no
- `errors.E_RESERVED_HUMAN_ONLY` — हे फक्त एखादी व्यक्तीच करू शकते. Copilot ते तुमच्यासाठी तयार करू शकतो. // reviewed: no
- `errors.E_CONFIRMATION_REQUIRED` — यासाठी तुमची पुष्टी हवी. // reviewed: no
- `errors.E_CONFIRMATION_INVALID` — पुष्टीची मुदत संपली. पुन्हा पुष्टी करा. // reviewed: no
- `errors.E_RATE_LIMITED` — खूप विनंत्या. थोडे थांबून पुन्हा प्रयत्न करा. // reviewed: no
- `errors.E_COPILOT_QUOTA` — Copilot चा आजचा मोफत कोटा संपला. बाकी सर्व काम करते. // reviewed: no
- `errors.E_ALREADY_EXISTS` — हे आधीच अस्तित्वात आहे. // reviewed: no
- `errors.E_LAST_ADMIN` — संस्थेत किमान एक सक्रिय अॅडमिन असणे आवश्यक आहे. // reviewed: no
- `errors.E_INVITE_EXPIRED` — या आमंत्रणाची मुदत संपली. नवीन आमंत्रण मागवा. // reviewed: no
- `errors.E_INVITE_USED` — हे आमंत्रण आधीच वापरले गेले आहे. // reviewed: no
- `errors.E_INVITE_EMAIL_MISMATCH` — हे आमंत्रण दुसऱ्या ईमेल पत्त्यावर पाठवले होते. // reviewed: no
- `errors.E_INTERNAL` — आमच्या बाजूने काहीतरी चुकले. // reviewed: no
- `errors.E_NETWORK` — HerbProof पर्यंत पोहोचता येत नाही. तुमचे कनेक्शन तपासा आणि पुन्हा प्रयत्न करा. // reviewed: no

### theme

- `theme.label` — थीम // reviewed: no
- `theme.pill.light` — लाइट · डार्कवर जा // reviewed: no
- `theme.pill.dark` — डार्क · लाइटवर जा // reviewed: no
- `theme.switchTo.light` — लाइट थीमवर जा // reviewed: no
- `theme.switchTo.dark` — डार्क थीमवर जा // reviewed: no
- `theme.option.light` — लाइट // reviewed: no
- `theme.option.dark` — डार्क // reviewed: no
- `theme.option.system` — सिस्टम // reviewed: no

### common

- `common.close` — बंद करा // reviewed: no

### status

- `status.lot.DRAFT` — मसुदा // reviewed: no
- `status.lot.ACTIVE` — सक्रिय // reviewed: no
- `status.lot.IN_TRANSIT` — वाटेत // reviewed: no
- `status.lot.DEPLETED` — संपले // reviewed: no
- `status.lot.QUARANTINED` — क्वारंटीनमध्ये // reviewed: no
- `status.lot.REJECTED` — नाकारले // reviewed: no
- `status.transfer.DISPATCHED` — वाटेत // reviewed: no
- `status.transfer.RECEIVED` — मिळाले // reviewed: no
- `status.transfer.RECEIVED_WITH_DISCREPANCY` — फरकासह मिळाले // reviewed: no
- `status.transfer.CANCELLED` — रद्द // reviewed: no
- `status.order.REQUESTED` — विनंती केली // reviewed: no
- `status.order.ACCEPTED` — स्वीकारले // reviewed: no
- `status.order.REJECTED` — नाकारले // reviewed: no
- `status.order.IN_PROGRESS` — सुरू // reviewed: no
- `status.order.SUBMITTED` — सादर // reviewed: no
- `status.order.SIGNED` — स्वाक्षरीत // reviewed: no
- `status.order.CANCELLED` — रद्द // reviewed: no
- `status.result.DRAFT` — मसुदा // reviewed: no
- `status.result.SUBMITTED` — सादर // reviewed: no
- `status.result.RETURNED` — परत पाठवले // reviewed: no
- `status.result.SIGNED` — स्वाक्षरीत // reviewed: no
- `status.result.SUPERSEDED` — बदलले // reviewed: no
- `status.review.OPEN` — खुले // reviewed: no
- `status.review.DECIDED` — निर्णय झाला // reviewed: no
- `status.review.CANCELLED` — रद्द // reviewed: no
- `status.verdict.CONFORMING` — अनुरूप // reviewed: no
- `status.verdict.NON_CONFORMING` — अननुरूप // reviewed: no
- `status.verdict.MISSING` — उपलब्ध नाही // reviewed: no
- `status.verdict.NOT_TESTED` — चाचणी नाही // reviewed: no
- `status.verdict.INCONCLUSIVE` — अनिर्णित // reviewed: no
- `status.verdict.REPORTED` — नोंदवले // reviewed: no
- `status.verdict.PASS` — पास // reviewed: no
- `status.verdict.FAIL` — नापास // reviewed: no
- `status.verdict.INCOMPLETE` — अपूर्ण // reviewed: no
- `status.alert.UNDER_INVESTIGATION` — चौकशी सुरू // reviewed: no
- `status.alert.RECALLED` — परत मागवले // reviewed: no

### evidence

- `evidence.DECLARED` — जाहीर // reviewed: no
- `evidence.LAB_SIGNED` — लॅब-स्वाक्षरीत // reviewed: no
- `evidence.QA_DECIDED` — QA-निर्णीत // reviewed: no
- `evidence.SYNTHETIC` — कृत्रिम // reviewed: no

### chip

- `chip.recalled` — परत मागवले // reviewed: no
- `chip.investigation` — चौकशी सुरू // reviewed: no

### qty

- `qty.unit.kg` — kg // reviewed: no
- `qty.unit.q` — q // reviewed: no
- `qty.unitSwitch` — एकक // reviewed: no
- `qty.helper` — = {grams} g // reviewed: no
- `qty.tooManyDecimals` — {unit} मध्ये जास्तीत जास्त {max} दशांश. // reviewed: no
- `qty.negative` — प्रमाण ऋण असू शकत नाही. // reviewed: no
- `qty.invalid` — संख्या लिहा, उदा. 120.5 // reviewed: no

### massBalance

- `massBalance.in` — इनपुट // reviewed: no
- `massBalance.outLoss` — आउटपुट + घट // reviewed: no
- `massBalance.balanced` — संतुलित // reviewed: no
- `massBalance.under` — कमी {kg} kg // reviewed: no
- `massBalance.over` — जास्त {kg} kg // reviewed: no
- `massBalance.label` — वस्तुमान संतुलन // reviewed: no

### disposition

- `disposition.ACCEPT` — स्वीकारा // reviewed: no
- `disposition.QUARANTINE` — क्वारंटीन // reviewed: no
- `disposition.REJECT` — नाकारा // reviewed: no
- `disposition.underReview` — पुनरावलोकनाधीन // reviewed: no
- `disposition.remaining` — उरलेले // reviewed: no
- `disposition.reason` — कारण // reviewed: no
- `disposition.reasonHint` — किमान 10 अक्षरे. // reviewed: no
- `disposition.decide` — निर्णय घ्या // reviewed: no

### evalTable

- `evalTable.parameter` — मापदंड // reviewed: no
- `evalTable.result` — निकाल // reviewed: no
- `evalTable.limit` — मर्यादा // reviewed: no
- `evalTable.verdict` — निर्णय // reviewed: no
- `evalTable.rule` — नियम // reviewed: no
- `evalTable.pinned` — Spec v{version} · {code} वर निश्चित // reviewed: no
- `evalTable.spec` — Spec v{version} // reviewed: no
- `evalTable.caption` — विनिर्देश मूल्यमापन // reviewed: no

### timeline

- `timeline.showChanges` — बदल दाखवा // reviewed: no
- `timeline.hideChanges` — बदल लपवा // reviewed: no
- `timeline.viaCopilot` — COPILOT द्वारे // reviewed: no
- `timeline.before` — आधी // reviewed: no
- `timeline.after` — नंतर // reviewed: no

### dataTable

- `dataTable.loadMore` — आणखी दाखवा // reviewed: no
- `dataTable.showing` — {total} पैकी {count} // reviewed: no
- `dataTable.showingMore` — {count}+ पैकी {count} // reviewed: no

### lineage

- `lineage.label` — वंशावळ आलेख // reviewed: no
- `lineage.direction` — दिशा // reviewed: no
- `lineage.UP` — वरच्या दिशेने // reviewed: no
- `lineage.DOWN` — खालच्या दिशेने // reviewed: no
- `lineage.BOTH` — दोन्ही // reviewed: no
- `lineage.zoomIn` — झूम इन // reviewed: no
- `lineage.zoomOut` — झूम आउट // reviewed: no
- `lineage.fit` — पूर्ण दाखवा // reviewed: no
- `lineage.minimap` — सारांश नकाशा // reviewed: no
- `lineage.summary` — लॉट सारांश // reviewed: no
- `lineage.holder` — धारक // reviewed: no
- `lineage.quantity` — प्रमाण // reviewed: no
- `lineage.material` — साहित्य // reviewed: no
- `lineage.share` — फोकसमधील वाटा // reviewed: no
- `lineage.openLot` — लॉट उघडा // reviewed: no
- `lineage.focus` — फोकस लॉट // reviewed: no
- `lineage.notOwn` — दुसऱ्या संस्थेकडे // reviewed: no

### shell

- `shell.skipToContent` — थेट मजकुराकडे जा // reviewed: no
- `shell.nav.label` — मुख्य नेव्हिगेशन // reviewed: no
- `shell.nav.groups.field` — शेतात // reviewed: no
- `shell.nav.groups.lab` — लॅबमध्ये // reviewed: no
- `shell.nav.groups.quality` — गुणवत्ता // reviewed: no
- `shell.nav.groups.records` — नोंदी // reviewed: no
- `shell.nav.items.mywork` — माझे काम // reviewed: no
- `shell.nav.items.lots` — लॉट // reviewed: no
- `shell.nav.items.operations` — प्रक्रिया // reviewed: no
- `shell.nav.items.transfers` — हस्तांतरण // reviewed: no
- `shell.nav.items.samples` — नमुने // reviewed: no
- `shell.nav.items.sites` — ठिकाणे // reviewed: no
- `shell.nav.items.labOrders` — लॅब ऑर्डर // reviewed: no
- `shell.nav.items.signoff` — स्वाक्षरी // reviewed: no
- `shell.nav.items.qaReviews` — QA पुनरावलोकने // reviewed: no
- `shell.nav.items.trace` — ट्रेस // reviewed: no
- `shell.nav.items.specs` — विनिर्देश // reviewed: no
- `shell.nav.items.catalog` — कॅटलॉग // reviewed: no
- `shell.nav.items.copilotLog` — Copilot लॉग // reviewed: no
- `shell.nav.items.audit` — ऑडिट // reviewed: no
- `shell.nav.items.notifications` — सूचना // reviewed: no
- `shell.nav.items.settings` — सेटिंग्ज // reviewed: no
- `shell.nav.items.help` — मदत // reviewed: no
- `shell.nav.items.more` — आणखी // reviewed: no
- `shell.nav.collapse` — साइडबार लहान करा // reviewed: no
- `shell.nav.expand` — साइडबार मोठा करा // reviewed: no
- `shell.nav.openMenu` — मेनू उघडा // reviewed: no
- `shell.nav.closeMenu` — मेनू बंद करा // reviewed: no
- `shell.org.switcher` — संस्था बदला // reviewed: no
- `shell.org.create` — संस्था तयार करा // reviewed: no
- `shell.org.sandbox` — सँडबॉक्स संस्था // reviewed: no
- `shell.org.current` — सध्याची संस्था // reviewed: no
- `shell.orgKind.COLLECTOR` — संग्राहक // reviewed: no
- `shell.orgKind.PROCESSOR` — प्रक्रियाकार // reviewed: no
- `shell.orgKind.LAB` — लॅब // reviewed: no
- `shell.orgKind.MANUFACTURER` — उत्पादक // reviewed: no
- `shell.role.ORG_ADMIN` — अॅडमिन // reviewed: no
- `shell.role.COLLECTOR` — संग्राहक // reviewed: no
- `shell.role.PROCESSOR` — प्रक्रियाकार // reviewed: no
- `shell.role.LAB_TECH` — लॅब तंत्रज्ञ // reviewed: no
- `shell.role.LAB_SIGNATORY` — लॅब स्वाक्षरीकर्ता // reviewed: no
- `shell.role.QA_MANAGER` — QA व्यवस्थापक // reviewed: no
- `shell.search.trigger` — लॉट, ऑर्डर शोधा… // reviewed: no
- `shell.search.label` — शोधा // reviewed: no
- `shell.language.label` — भाषा // reviewed: no
- `shell.language.en` — EN // reviewed: no
- `shell.language.hi` — हि // reviewed: no
- `shell.language.mr` — म // reviewed: no
- `shell.language.enName` — English // reviewed: no
- `shell.language.hiName` — हिन्दी // reviewed: no
- `shell.language.mrName` — मराठी // reviewed: no
- `shell.notifications.label` — सूचना // reviewed: no
- `shell.notifications.unread` — न वाचलेल्या सूचना // reviewed: no
- `shell.notifications.viewAll` — सर्व पाहा // reviewed: no
- `shell.notifications.empty` — नवीन सूचना नाहीत. // reviewed: no
- `shell.account.menu` — खाते मेनू // reviewed: no
- `shell.account.profile` — प्रोफाइल // reviewed: no
- `shell.account.theme` — थीम // reviewed: no
- `shell.account.switchRole` — भूमिका बदला // reviewed: no
- `shell.account.signOut` — साइन आउट // reviewed: no
- `shell.sandbox.chip` — सँडबॉक्स · कृत्रिम डेटा // reviewed: no
- `shell.sandbox.ribbon` — सँडबॉक्स · तुम्ही {org} मध्ये <b>{role}</b> आहात · कृत्रिम डेटा // reviewed: no
- `shell.sandbox.switchRole` — भूमिका बदला // reviewed: no
- `shell.sandbox.reset` — रीसेट // reviewed: no
- `shell.sandbox.resetConfirm` — सँडबॉक्स रीसेट करायचा? त्यातील सर्वजण कथेच्या सुरुवातीला परत जातील. // reviewed: no
- `shell.sandbox.resetting` — सँडबॉक्स रीसेट होत आहे… // reviewed: no
- `shell.breadcrumb` — मार्ग // reviewed: no
- `shell.copilot` — Copilot // reviewed: no
- `shell.shortcuts.title` — कीबोर्ड शॉर्टकट // reviewed: no
- `shell.shortcuts.palette` — कमांड पॅलेट उघडा // reviewed: no
- `shell.shortcuts.copilot` — Copilot वर जा // reviewed: no
- `shell.shortcuts.lots` — लॉटवर जा // reviewed: no
- `shell.shortcuts.mywork` — माझे काम वर जा // reviewed: no
- `shell.shortcuts.trace` — ट्रेसवर जा // reviewed: no
- `shell.shortcuts.help` — कीबोर्ड शॉर्टकट दाखवा // reviewed: no
- `shell.shortcuts.sidebar` — साइडबार लहान किंवा मोठा करा // reviewed: no
- `shell.palette.title` — कमांड पॅलेट // reviewed: no
- `shell.palette.description` — लॉट, ऑर्डर, पुनरावलोकने आणि कृती शोधा // reviewed: no
- `shell.palette.placeholder` — लॉट, ऑर्डर, कृती शोधा… // reviewed: no
- `shell.palette.empty` — काहीही सापडले नाही. // reviewed: no
- `shell.palette.searching` — शोधत आहे… // reviewed: no
- `shell.palette.groups.lots` — लॉट // reviewed: no
- `shell.palette.groups.orders` — ऑर्डर // reviewed: no
- `shell.palette.groups.reviews` — पुनरावलोकने // reviewed: no
- `shell.palette.groups.actions` — कृती // reviewed: no
- `shell.palette.groups.navigate` — येथे जा // reviewed: no
- `shell.page.moreActions` — आणखी पर्याय // reviewed: no

### mywork

- `mywork.kicker` — माझे काम // reviewed: no
- `mywork.greeting.morning` — सुप्रभात, {name} // reviewed: no
- `mywork.greeting.afternoon` — नमस्कार, {name} // reviewed: no
- `mywork.greeting.evening` — शुभ संध्याकाळ, {name} // reviewed: no
- `mywork.summary` — {count, plural, =0 {आज तुमच्यासाठी काही काम नाही.} other {आज {n} कामे तुमची वाट पाहत आहेत.}} // reviewed: no
- `mywork.viewAll` — सर्व पाहा → // reviewed: no
- `mywork.readouts` — तुमची रांग // reviewed: no
- `mywork.sections.draft_lots` — सादर करायचे मसुदा लॉट // reviewed: no
- `mywork.sections.incoming_transfers` — स्वीकारायचे येणारे हस्तांतरण // reviewed: no
- `mywork.sections.recently_submitted` — नुकतेच सादर केलेले // reviewed: no
- `mywork.sections.lots_ready_to_process` — प्रक्रियेसाठी तयार लॉट // reviewed: no
- `mywork.sections.samples_to_send` — पाठवायचे नमुने // reviewed: no
- `mywork.sections.orders_awaiting_lab` — लॅबच्या प्रतीक्षेतील चाचणी ऑर्डर // reviewed: no
- `mywork.sections.lab_new_orders` — स्वीकारायचे नवीन चाचणी ऑर्डर // reviewed: no
- `mywork.sections.lab_in_progress` — सुरू // reviewed: no
- `mywork.sections.lab_returned_to_me` — मला परत पाठवलेले // reviewed: no
- `mywork.sections.awaiting_my_signature` — माझ्या स्वाक्षरीच्या प्रतीक्षेत // reviewed: no
- `mywork.sections.amendments_in_progress` — सुरू असलेल्या दुरुस्त्या // reviewed: no
- `mywork.sections.qa_reviews_open` — उघडी QA पुनरावलोकने // reviewed: no
- `mywork.sections.signed_results_without_review` — पुनरावलोकन न झालेले स्वाक्षरीत निकाल // reviewed: no
- `mywork.sections.open_investigations` — उघड्या चौकशी // reviewed: no
- `mywork.sections.affected_own_stock` — प्रभावित — स्वतःचा साठा // reviewed: no
- `mywork.sections.quarantined_lots` — क्वारंटीनमधील लॉट // reviewed: no
- `mywork.sections.pending_invites` — प्रलंबित आमंत्रणे // reviewed: no
- `mywork.sections.partner_requests` — भागीदारी विनंत्या // reviewed: no
- `mywork.sections.specs_in_draft` — मसुद्यातील विनिर्देश // reviewed: no
- `mywork.banner.text` — <b>{code} ची चौकशी सुरू आहे.</b> {org} ने {date} रोजी चौकशी सुरू केली. ट्रेस पाहा. // reviewed: no
- `mywork.banner.action` — ट्रेस उघडा → // reviewed: no
- `mywork.empty.title` — सध्या तुमच्यासाठी काही काम नाही. // reviewed: no
- `mywork.empty.recordHarvest` — कापणी नोंदवा // reviewed: no
- `mywork.empty.viewOrders` — सर्व ऑर्डर पाहा // reviewed: no

### lots

- `lots.part.ROOT` — मूळ // reviewed: no
- `lots.part.RHIZOME` — कंद // reviewed: no
- `lots.part.LEAF` — पान // reviewed: no
- `lots.part.BARK` — साल // reviewed: no
- `lots.part.STEM` — खोड // reviewed: no
- `lots.part.FLOWER` — फूल // reviewed: no
- `lots.part.FRUIT` — फळ // reviewed: no
- `lots.part.SEED` — बी // reviewed: no
- `lots.part.WHOLE_PLANT` — संपूर्ण वनस्पती // reviewed: no
- `lots.part.OTHER` — इतर // reviewed: no
- `lots.form.FRESH` — ताजे // reviewed: no
- `lots.form.DRIED_WHOLE` — वाळलेले, अख्खे // reviewed: no
- `lots.form.CUT` — कापलेले // reviewed: no
- `lots.form.POWDER` — चूर्ण // reviewed: no
- `lots.form.OTHER` — इतर // reviewed: no
- `lots.origin.SOURCE` — स्रोत · {site} // reviewed: no
- `lots.origin.DERIVED` — {count, plural, other {व्युत्पन्न · {n} इनपुट}} // reviewed: no
- `lots.list.title` — लॉट // reviewed: no
- `lots.list.description` — तुमच्या संस्थेकडे असलेले किंवा असलेले सर्व काही. // reviewed: no
- `lots.list.new` — नवीन लॉट // reviewed: no
- `lots.list.exportCsv` — CSV निर्यात करा // reviewed: no
- `lots.list.search` — कोड, साहित्य किंवा ठिकाण // reviewed: no
- `lots.list.filters.status` — स्थिती // reviewed: no
- `lots.list.filters.material` — साहित्य // reviewed: no
- `lots.list.filters.site` — ठिकाण // reviewed: no
- `lots.list.filters.investigation` — चौकशी सुरू // reviewed: no
- `lots.list.filters.recalled` — परत मागवलेले // reviewed: no
- `lots.list.filters.clearAll` — सर्व काढा // reviewed: no
- `lots.list.filters.remove` — फिल्टर काढा: {label} // reviewed: no
- `lots.list.columns.code` — कोड // reviewed: no
- `lots.list.columns.material` — साहित्य // reviewed: no
- `lots.list.columns.quantity` — प्रमाण // reviewed: no
- `lots.list.columns.status` — स्थिती // reviewed: no
- `lots.list.columns.holder` — धारक // reviewed: no
- `lots.list.columns.origin` — उगम // reviewed: no
- `lots.list.columns.updated` — अद्ययावत // reviewed: no
- `lots.list.you` — तुम्ही // reviewed: no
- `lots.list.select` — {code} निवडा // reviewed: no
- `lots.list.selectAll` — सर्व निवडा // reviewed: no
- `lots.list.bulk.selected` — {n} निवडले // reviewed: no
- `lots.list.bulk.merge` — निवडलेले एकत्र करा // reviewed: no
- `lots.list.bulk.requestTest` — चाचणीची विनंती करा // reviewed: no
- `lots.list.bulk.mergeRule` — एकत्र करण्यासाठी एकाच साहित्याचे दोन किंवा अधिक सक्रिय लॉट निवडा. // reviewed: no
- `lots.list.empty.title` — अजून एकही लॉट नाही. तुमची पहिली कापणी नोंदवा. // reviewed: no
- `lots.list.empty.action` — नवीन लॉट // reviewed: no
- `lots.list.emptyFiltered.title` — या फिल्टरशी जुळणारे लॉट नाहीत. // reviewed: no
- `lots.list.emptyFiltered.action` — फिल्टर काढा // reviewed: no
- `lots.create.titleNew` — नवीन लॉट // reviewed: no
- `lots.create.titleEdit` — मसुदा संपादित करा // reviewed: no
- `lots.create.sections.what` — काय // reviewed: no
- `lots.create.sections.howMuch` — किती // reviewed: no
- `lots.create.sections.whereWhen` — कुठे आणि केव्हा // reviewed: no
- `lots.create.sections.evidence` — पुरावा // reviewed: no
- `lots.create.sections.notes` — टिपा // reviewed: no
- `lots.create.fields.material` — साहित्य // reviewed: no
- `lots.create.fields.plantPart` — वनस्पतीचा भाग // reviewed: no
- `lots.create.fields.form` — स्वरूप // reviewed: no
- `lots.create.fields.cultivation` — लागवड // reviewed: no
- `lots.create.fields.quantity` — प्रमाण // reviewed: no
- `lots.create.fields.packageCount` — पॅकेजची संख्या // reviewed: no
- `lots.create.fields.packageType` — पॅकेजचा प्रकार // reviewed: no
- `lots.create.fields.site` — ठिकाण // reviewed: no
- `lots.create.fields.collectionDate` — संकलनाची तारीख // reviewed: no
- `lots.create.fields.collectors` — संग्राहकांची नावे // reviewed: no
- `lots.create.fields.notes` — टिपा // reviewed: no
- `lots.create.materialPlaceholder` — सामान्य किंवा वनस्पतिशास्त्रीय नावाने शोधा // reviewed: no
- `lots.create.recentlyUsed` — अलीकडे वापरलेले // reviewed: no
- `lots.create.cultivation.WILD` — जंगलातून संकलित // reviewed: no
- `lots.create.cultivation.CULTIVATED` — लागवडीतून // reviewed: no
- `lots.create.packageType.BAG` — पिशवी // reviewed: no
- `lots.create.packageType.SACK` — पोते // reviewed: no
- `lots.create.packageType.DRUM` — ड्रम // reviewed: no
- `lots.create.packageType.BOX` — खोके // reviewed: no
- `lots.create.optional` — ऐच्छिक // reviewed: no
- `lots.create.addSite` — ठिकाण जोडा // reviewed: no
- `lots.create.collectorsHint` — महिला संग्राहकांना श्रेय देण्यासाठी नोंदवले जाते // reviewed: no
- `lots.create.futureDate` — संकलनाची तारीख भविष्यातील असू शकत नाही. // reviewed: no
- `lots.create.dropzone` — फोटो किंवा PDF येथे टाका, किंवा निवडा // reviewed: no
- `lots.create.dropzoneLimits` — प्रत्येकी 5 MB पर्यंत · JPEG, PNG, WebP, PDF // reviewed: no
- `lots.create.removeFile` — {name} काढा // reviewed: no
- `lots.create.notesCounter` — {used} / {max} // reviewed: no
- `lots.create.preview.label` — लेबल पूर्वावलोकन // reviewed: no
- `lots.create.preview.codePending` — सादर केल्यावर कोड मिळेल // reviewed: no
- `lots.create.preview.requirements` — सादर करण्यासाठी // reviewed: no
- `lots.create.preview.reqMaterial` — साहित्य // reviewed: no
- `lots.create.preview.reqQuantity` — प्रमाण > 0 // reviewed: no
- `lots.create.preview.reqSite` — ठिकाण // reviewed: no
- `lots.create.preview.reqDate` — तारीख // reviewed: no
- `lots.create.autosave.saved` — जतन केले · {time} // reviewed: no
- `lots.create.autosave.saving` — जतन होत आहे… // reviewed: no
- `lots.create.autosave.failed` — जतन झाले नाही · पुन्हा प्रयत्न करा // reviewed: no
- `lots.create.discard` — मसुदा काढून टाका // reviewed: no
- `lots.create.discardConfirm.title` — हा मसुदा काढून टाकायचा? // reviewed: no
- `lots.create.discardConfirm.body` — मसुदा हटवला जाईल. काहीही सादर झालेले नव्हते. // reviewed: no
- `lots.create.discardConfirm.confirm` — मसुदा काढून टाका // reviewed: no
- `lots.create.discardConfirm.cancel` — संपादन सुरू ठेवा // reviewed: no
- `lots.create.saveClose` — जतन करा आणि बंद करा // reviewed: no
- `lots.create.submit` — लॉट सादर करा // reviewed: no
- `lots.create.submitDialog.title` — हा लॉट सादर करायचा? // reviewed: no
- `lots.create.submitDialog.warning` — सादर केल्यानंतर प्रमाण फक्त प्रक्रियांद्वारेच बदलू शकते. // reviewed: no
- `lots.create.submitDialog.back` — मागे // reviewed: no
- `lots.create.submitDialog.confirm` — सादर करा // reviewed: no
- `lots.create.submitted` — {code} सादर झाला. // reviewed: no
- `lots.create.errorSummary` — सादर करण्यापूर्वी हे दुरुस्त करा: // reviewed: no
- `lots.detail.actions.trace` — ट्रेस // reviewed: no
- `lots.detail.actions.requestTest` — चाचणीची विनंती करा // reviewed: no
- `lots.detail.actions.publishPassport` — पासपोर्ट प्रकाशित करा // reviewed: no
- `lots.detail.actions.more` — आणखी पर्याय // reviewed: no
- `lots.detail.actions.recall` — परत मागवा // reviewed: no
- `lots.detail.actions.amend` — घोषणेत दुरुस्ती करा // reviewed: no
- `lots.detail.actions.copyLink` — लिंक कॉपी करा // reviewed: no
- `lots.detail.actions.linkCopied` — लिंक कॉपी झाली. // reviewed: no
- `lots.detail.disposition.accepted` — स्वीकारले {qty} // reviewed: no
- `lots.detail.disposition.quarantined` — क्वारंटीन {qty} // reviewed: no
- `lots.detail.disposition.rejected` — नाकारले {qty} // reviewed: no
- `lots.detail.banner.investigation` — चौकशी सुरू आहे. {org} ने {date} रोजी {reason} नंतर सुरू केली. {orgs, plural, other {{m} संस्थांचे}} {lots, plural, other {{n} लॉट}} चिन्हांकित केले. // reviewed: no
- `lots.detail.banner.openTrace` — ट्रेस उघडा → // reviewed: no
- `lots.detail.banner.recalled` — {org} ने {date} रोजी परत मागवले // reviewed: no
- `lots.detail.banner.you` — तुम्ही // reviewed: no
- `lots.detail.readouts.onHand` — हाती // reviewed: no
- `lots.detail.readouts.received` — मिळाले // reviewed: no
- `lots.detail.readouts.declared` — जाहीर // reviewed: no
- `lots.detail.readouts.damaged` — वाटेत खराब झाले // reviewed: no
- `lots.detail.readouts.sampled` — नमुना घेतला // reviewed: no
- `lots.detail.readouts.origin` — उगम // reviewed: no
- `lots.detail.tabs.overview` — आढावा // reviewed: no
- `lots.detail.tabs.lineage` — वंशावळ // reviewed: no
- `lots.detail.tabs.custody` — ताबा // reviewed: no
- `lots.detail.tabs.lab` — लॅब // reviewed: no
- `lots.detail.tabs.qa` — QA // reviewed: no
- `lots.detail.tabs.evidence` — पुरावा // reviewed: no
- `lots.detail.tabs.history` — इतिहास // reviewed: no
- `lots.detail.tabs.withCount` — {label} ({n}) // reviewed: no
- `lots.detail.openGraph` — पूर्ण आलेख उघडा → // reviewed: no
- `lots.detail.share` — या लॉटचा ≈ {share}% भाग {holder} कडून आला // reviewed: no
- `lots.detail.historyCard` — इतिहास // reviewed: no
- `lots.detail.custody.columns.transfer` — हस्तांतरण // reviewed: no
- `lots.detail.custody.columns.route` — कुठून → कुठे // reviewed: no
- `lots.detail.custody.columns.quantity` — प्रमाण // reviewed: no
- `lots.detail.custody.columns.status` — स्थिती // reviewed: no
- `lots.detail.custody.columns.dates` — तारखा // reviewed: no
- `lots.detail.custody.holders` — धारकांचा इतिहास // reviewed: no
- `lots.detail.lab.pinned` — Spec v{version} निश्चित // reviewed: no
- `lots.detail.lab.latest` — नवीनतम निकाल संच // reviewed: no
- `lots.detail.lab.none` — या लॉटसाठी अजून चाचणी ऑर्डर नाहीत. // reviewed: no
- `lots.detail.qa.columns.decision` — निर्णय // reviewed: no
- `lots.detail.qa.columns.allocation` — वाटप // reviewed: no
- `lots.detail.qa.columns.reason` — कारण // reviewed: no
- `lots.detail.qa.columns.decider` — निर्णय घेणारे // reviewed: no
- `lots.detail.qa.none` — या लॉटचे अजून QA पुनरावलोकन नाही. // reviewed: no
- `lots.detail.evidence.uploaded` — {name} यांनी अपलोड केले · {date} // reviewed: no
- `lots.detail.evidence.supersede` — नव्या आवृत्तीने बदला // reviewed: no
- `lots.detail.evidence.none` — कोणतीही फाइल जोडलेली नाही. // reviewed: no
- `lots.detail.partnerView` — फक्त पाहण्यासाठी: उघड्या चौकशीसाठी तुमच्याशी शेअर केले आहे. // reviewed: no

### ops

- `ops.titles.merge` — लॉट एकत्र करा // reviewed: no
- `ops.titles.split` — लॉट विभागा // reviewed: no
- `ops.titles.process` — प्रक्रिया करा // reviewed: no
- `ops.shared.picker` — लॉट निवडा // reviewed: no
- `ops.shared.pickerEmpty` — वापरण्याजोगे लॉट नाहीत. फक्त तुमच्या संस्थेकडील सक्रिय लॉट वापरता येतात. // reviewed: no
- `ops.shared.remove` — काढा // reviewed: no
- `ops.shared.imbalance` — इनपुट आणि आउटपुटमध्ये {kg} kg चा फरक आहे. तो घट म्हणून नोंदवा किंवा प्रमाण दुरुस्त करा. // reviewed: no
- `ops.shared.created` — {code} तयार झाला // reviewed: no
- `ops.merge.inputs` — इनपुट // reviewed: no
- `ops.merge.addInput` — लॉट जोडा // reviewed: no
- `ops.merge.sameMaterial` — फक्त एकाच साहित्याचे लॉट एकत्र करता येतात. // reviewed: no
- `ops.merge.wholeOnly` — फक्त संपूर्ण लॉट. // reviewed: no
- `ops.merge.output` — आउटपुट {code} · {qty} // reviewed: no
- `ops.merge.submit` — {count, plural, other {{n} लॉट एकत्र करा}} // reviewed: no
- `ops.split.parent` — मूळ लॉट // reviewed: no
- `ops.split.outputs` — आउटपुट // reviewed: no
- `ops.split.addOutput` — + आउटपुट जोडा // reviewed: no
- `ops.split.outputLabel` — आउटपुट {n} // reviewed: no
- `ops.split.remainder` — मूळ लॉटमध्ये राहील // reviewed: no
- `ops.split.maxOutputs` — जास्तीत जास्त 10 आउटपुट. // reviewed: no
- `ops.split.submit` — {count, plural, other {{n} लॉटमध्ये विभागा}} // reviewed: no
- `ops.process.steps` — टप्पे // reviewed: no
- `ops.process.step.CLEAN` — स्वच्छता // reviewed: no
- `ops.process.step.SORT` — वर्गीकरण // reviewed: no
- `ops.process.step.DRY` — वाळवणे // reviewed: no
- `ops.process.step.CUT` — कापणे // reviewed: no
- `ops.process.step.GRIND` — दळणे // reviewed: no
- `ops.process.step.SIEVE` — चाळणे // reviewed: no
- `ops.process.step.BLEND` — मिश्रण // reviewed: no
- `ops.process.step.PACK` — पॅकिंग // reviewed: no
- `ops.process.outputForm` — आउटपुटचे स्वरूप // reviewed: no
- `ops.process.output` — आउटपुट // reviewed: no
- `ops.process.losses` — घट // reviewed: no
- `ops.process.addLoss` — + घट जोडा // reviewed: no
- `ops.process.lossNote` — टीप // reviewed: no
- `ops.process.yield` — उतारा // reviewed: no
- `ops.process.lossCategory.MOISTURE` — ओलावा // reviewed: no
- `ops.process.lossCategory.FOREIGN_MATTER` — बाहेरील पदार्थ // reviewed: no
- `ops.process.lossCategory.DUST` — धूळ // reviewed: no
- `ops.process.lossCategory.SPILLAGE` — सांडणे // reviewed: no
- `ops.process.lossCategory.TRANSIT_DAMAGE` — वाटेत नुकसान // reviewed: no
- `ops.process.lossCategory.TRANSIT_SHORTAGE` — वाटेत तूट // reviewed: no
- `ops.process.lossCategory.OTHER` — इतर // reviewed: no
- `ops.process.submit` — प्रक्रिया करा // reviewed: no

### transfers

- `transfers.list.title` — हस्तांतरण // reviewed: no
- `transfers.list.description` — तुमची संस्था आणि तिच्या भागीदारांमध्ये ये-जा करणारे लॉट. // reviewed: no
- `transfers.list.tabs.incoming` — येणारे // reviewed: no
- `transfers.list.tabs.outgoing` — जाणारे // reviewed: no
- `transfers.list.columns.transfer` — हस्तांतरण // reviewed: no
- `transfers.list.columns.lot` — लॉट // reviewed: no
- `transfers.list.columns.direction` — दिशा // reviewed: no
- `transfers.list.columns.quantity` — प्रमाण // reviewed: no
- `transfers.list.columns.status` — स्थिती // reviewed: no
- `transfers.list.columns.date` — तारीख // reviewed: no
- `transfers.list.direction.IN` — येणारे // reviewed: no
- `transfers.list.direction.OUT` — जाणारे // reviewed: no
- `transfers.list.dispatch` — लॉट पाठवा // reviewed: no
- `transfers.list.empty.incoming` — तुमच्याकडे सध्या काहीही येत नाही. // reviewed: no
- `transfers.list.empty.outgoing` — तुम्ही अजून एकही लॉट पाठवलेला नाही. // reviewed: no
- `transfers.dispatch.title` — लॉट पाठवा // reviewed: no
- `transfers.dispatch.lot` — लॉट // reviewed: no
- `transfers.dispatch.partner` — भागीदाराला // reviewed: no
- `transfers.dispatch.partnerEmpty` — अजून सक्रिय भागीदार नाहीत. अॅडमिन सेटिंग्जमध्ये भागीदार जोडू शकतात. // reviewed: no
- `transfers.dispatch.wholeLot` — फक्त संपूर्ण लॉट पाठवता येतो. // reviewed: no
- `transfers.dispatch.readback` — {code} चे {qty} {org} ला पाठवायचे? // reviewed: no
- `transfers.dispatch.back` — मागे // reviewed: no
- `transfers.dispatch.confirm` — पाठवा // reviewed: no
- `transfers.dispatch.dispatched` — {code} पाठवला. // reviewed: no
- `transfers.receive.title` — स्वीकारा // reviewed: no
- `transfers.receive.readouts.lot` — लॉट // reviewed: no
- `transfers.receive.readouts.from` — कुठून // reviewed: no
- `transfers.receive.readouts.dispatched` — पाठवलेले // reviewed: no
- `transfers.receive.good` — चांगल्या स्थितीत मिळाले // reviewed: no
- `transfers.receive.damaged` — खराब झालेले // reviewed: no
- `transfers.receive.shortage` — तूट // reviewed: no
- `transfers.receive.note` — फरकाची टीप // reviewed: no
- `transfers.receive.noteRequired` — नुकसान किंवा तूट याचे वर्णन करा. // reviewed: no
- `transfers.receive.rule` — मिळालेले + खराब ≤ पाठवलेले. // reviewed: no
- `transfers.receive.cancel` — रद्द करा // reviewed: no
- `transfers.receive.receive` — स्वीकारा // reviewed: no
- `transfers.receive.receiveDiscrepancy` — फरकासह स्वीकारा // reviewed: no
- `transfers.receive.received` — {code} स्वीकारला. // reviewed: no
- `transfers.cancel.action` — हस्तांतरण रद्द करा // reviewed: no
- `transfers.cancel.confirm` — हे हस्तांतरण रद्द करायचे? लॉट तुमच्याकडेच राहील. // reviewed: no
- `transfers.cancel.cancelled` — हस्तांतरण रद्द झाले. // reviewed: no

### passport

- `passport.band.title` — लॉट पासपोर्ट // reviewed: no
- `passport.band.synthetic` — कृत्रिम डेटा // reviewed: no
- `passport.band.line` — धारक {holder} · जारीकर्ता {issuer} · प्रकाशित {date} // reviewed: no
- `passport.band.qr` — या पासपोर्टचा QR कोड // reviewed: no
- `passport.banner.investigation` — चौकशी सुरू // reviewed: no
- `passport.banner.investigationBody` — एका संबंधित लॉटवर चौकशी सुरू आहे. नोंदी बदलू शकतात. // reviewed: no
- `passport.banner.recalled` — परत मागवले // reviewed: no
- `passport.banner.recalledBody` — हा लॉट {date} रोजी परत मागवला गेला. // reviewed: no
- `passport.banner.verified` — पडताळलेल्या नोंदी // reviewed: no
- `passport.banner.verifiedBody` — स्वाक्षरीत लॅब निकाल आणि QA निर्णय नोंदवलेले आहेत. // reviewed: no
- `passport.origin.title` — उगम // reviewed: no
- `passport.origin.region` — {district}, {state} // reviewed: no
- `passport.origin.wild` — जंगलातून संकलित // reviewed: no
- `passport.origin.cultivated` — लागवडीतून // reviewed: no
- `passport.origin.collectorLots` — {count, plural, other {{n} संग्राहक लॉट}} // reviewed: no
- `passport.process.title` — प्रक्रिया // reviewed: no
- `passport.process.none` — कोणतीही प्रक्रिया नोंदवलेली नाही. // reviewed: no
- `passport.tests.title` — चाचण्या // reviewed: no
- `passport.tests.group` — मापदंड गट // reviewed: no
- `passport.tests.result` — निकाल // reviewed: no
- `passport.tests.evidence` — पुरावा // reviewed: no
- `passport.tests.none` — अजून स्वाक्षरीत चाचण्या नाहीत. // reviewed: no
- `passport.disclaimer` — हा पासपोर्ट वर नाव दिलेल्या संस्थांनी नोंदवलेल्या नोंदी दाखवतो. HerbProof साहित्याची चाचणी करत नाही. सँडबॉक्समध्ये दाखवलेल्या मर्यादा डेमो मूल्ये आहेत, अधिकृत फार्माकोपिया मर्यादा नाहीत. हा वैद्यकीय सल्ला नाही. // reviewed: no
- `passport.actions.about` — HerbProof म्हणजे काय? // reviewed: no
- `passport.actions.copy` — लिंक कॉपी करा // reviewed: no
- `passport.actions.copied` — लिंक कॉपी झाली. // reviewed: no
- `passport.revoked` — हा पासपोर्ट आता प्रकाशित नाही. // reviewed: no

### copilot

- `copilot.bar.label` — Copilot // reviewed: no
- `copilot.bar.placeholder` — HerbProof ला विचारा, किंवा तुम्ही काय केले ते सांगा… // reviewed: no
- `copilot.bar.shortcut` — ⌘J // reviewed: no
- `copilot.bar.expand` — पूर्ण दृश्य उघडा // reviewed: no
- `copilot.bar.collapse` — बारवर परत // reviewed: no
- `copilot.bar.orb` — बोलण्यासाठी दाबून ठेवा // reviewed: no
- `copilot.bar.send` — पाठवा // reviewed: no
- `copilot.state.listening` — ऐकत आहे // reviewed: no
- `copilot.state.onDevice` — {language} · डिव्हाइसवर // reviewed: no
- `copilot.state.step` — टप्पा {current} / {total} // reviewed: no
- `copilot.state.stop` — थांबवा · Esc // reviewed: no
- `copilot.state.speed.label` — वेग // reviewed: no
- `copilot.state.speed.x1` — 1× // reviewed: no
- `copilot.state.speed.x2` — 2× // reviewed: no
- `copilot.state.speed.instant` — ⚡त्वरित // reviewed: no
- `copilot.state.waiting` — <b>{action}</b> वर क्लिक करण्यास तयार… // reviewed: no
- `copilot.state.confirmClick` — क्लिकची पुष्टी करा // reviewed: no
- `copilot.state.reserved` — मी {code} साठी {screen} भरले आहे; {action} तुम्ही करायचे आहे; मी ते दाबणार नाही. // reviewed: no
- `copilot.state.showMe` — मला दाखवा // reviewed: no
- `copilot.state.done` — {code} · {steps} टप्पे · {duration} // reviewed: no
- `copilot.state.undoDraft` — मसुदा पूर्ववत करा // reviewed: no
- `copilot.state.openRecord` — नोंद उघडा // reviewed: no
- `copilot.state.tookOver` — टप्पा {n} वर थांबवले. तुमचे बदल राहतील. पुन्हा सुरू करण्यासाठी “continue” म्हणा. // reviewed: no
- `copilot.state.continue` — सुरू ठेवा // reviewed: no
- `copilot.state.quota` — {time} IST पर्यंत थांबवले (फ्री टियर). बाकी सर्व काम करते. // reviewed: no
- `copilot.cursor.typing` — Copilot · लिहित आहे // reviewed: no
- `copilot.cursor.clicking` — Copilot · क्लिक करत आहे // reviewed: no
- `copilot.cursor.reading` — Copilot · वाचत आहे // reviewed: no
- `copilot.runCard.working` — COPILOT काम करत आहे · {current} / {total} // reviewed: no
- `copilot.runCard.takeOver` — नियंत्रण घ्या // reviewed: no
- `copilot.runCard.hint` — नियंत्रण घेण्यासाठी फॉर्ममध्ये कुठेही क्लिक करा. तुमच्या पुष्टीशिवाय काहीही सादर होणार नाही. // reviewed: no
- `copilot.confirm.title` — “{action}” वर क्लिक करायचे? // reviewed: no
- `copilot.confirm.stop` — थांबवा // reviewed: no
- `copilot.confirm.edit` — संपादित करा // reviewed: no
- `copilot.confirm.confirm` — क्लिकची पुष्टी करा // reviewed: no
- `copilot.confirm.reserved` — राखीव // reviewed: no
- `copilot.full.title` — Copilot // reviewed: no
- `copilot.full.thread` — संभाषण // reviewed: no
- `copilot.full.suggestions` — सूचना // reviewed: no
- `copilot.full.suggest.today` — आज माझ्यासाठी काय काम आहे // reviewed: no
- `copilot.full.suggest.trace` — हा लॉट ट्रेस करा // reviewed: no
- `copilot.full.suggest.explain` — हा निकाल समजावून सांगा // reviewed: no
- `copilot.inControl` — आता नियंत्रण तुमच्याकडे आहे // reviewed: no
- `copilot.notPermitted` — यासाठी {role} भूमिका लागते, जी या संस्थेत तुमच्याकडे नाही. // reviewed: no
- `copilot.failed` — हे झाले नाही: {reason} // reviewed: no

### states

- `states.loading` — लोड होत आहे… // reviewed: no
- `states.cold.title` — सर्व्हर जागा होत आहे. फ्री टियर, साधारण एक मिनिट. वाट पाहण्याजोगे. // reviewed: no
- `states.cold.timer` — सर्व्हर जागा होत आहे · {time} // reviewed: no
- `states.cold.ready` — सर्व्हर जागा झाला. // reviewed: no
- `states.error.title` — काहीतरी चुकले. // reviewed: no
- `states.error.body` — पुन्हा प्रयत्न करा. वारंवार होत असल्यास आम्हाला त्रुटी कोड पाठवा. // reviewed: no
- `states.error.code` — त्रुटी कोड // reviewed: no
- `states.error.retry` — पुन्हा प्रयत्न करा // reviewed: no
- `states.error.copy` — त्रुटी कोड कॉपी करा // reviewed: no
- `states.error.copied` — त्रुटी कोड कॉपी झाला. // reviewed: no
- `states.forbidden.title` — तुम्हाला याची परवानगी नाही. // reviewed: no
- `states.forbidden.body` — हे दुसऱ्या संस्थेचे आहे, किंवा तुमची भूमिका हे उघडू शकत नाही. // reviewed: no
- `states.forbidden.action` — माझे काम वर जा // reviewed: no
- `states.notFound.title` — हा नमुना कुठेतरी भरकटला. // reviewed: no
- `states.notFound.body` — हे पान किंवा नोंद अस्तित्वात नाही, किंवा तुमच्याशी शेअर केलेली नाही. // reviewed: no
- `states.notFound.home` — माझे काम वर जा // reviewed: no
- `states.notFound.back` — मागे जा // reviewed: no
- `states.notFound.site` — साइटवर परत // reviewed: no
- `states.gravity` — गुरुत्वाकर्षण व्यवस्थित काम करते // reviewed: no
- `states.offline.title` — तुम्ही ऑफलाइन आहात. बदल वाट पाहतील. // reviewed: no
- `states.offline.back` — पुन्हा ऑनलाइन. // reviewed: no
