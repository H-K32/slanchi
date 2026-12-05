import { useState } from 'react';
import DangerStep from './report/DangerStep.jsx';
import TypesStep from './report/TypesStep.jsx';
import NeedsStep from './report/NeedsStep.jsx';
import DetailsStep from './report/DetailsStep.jsx';
import SuggestionsStep from './report/SuggestionsStep.jsx';
import SendStep from './report/SendStep.jsx';

const STEPS = ['danger', 'types', 'needs', 'details', 'suggestions', 'send'];

const EMPTY_FORM = {
  types: [],
  details: '',
  needs: [],
  when: '',
  where: '',
  region: 'other',
  under_18: false,
  within_72h: false,
};

export default function ReportFlow({ lang = 'en', onSuccess }) {
  const [step, setStep] = useState(0);
  const [inDanger, setInDanger] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [receiver, setReceiver] = useState('');

  function change(field, value) {
    setForm(f => ({ ...f, [field]: value }));
  }

  function applyDraft(draft) {
    setForm(f => ({
      ...f,
      types: draft.types?.length ? draft.types : f.types,
      needs: draft.needs?.length ? draft.needs : f.needs,
      when: draft.when ?? f.when,
      where: draft.where ?? f.where,
      details: draft.details ?? f.details,
    }));
  }

  function next() { setStep(s => s + 1); }
  function back() { setStep(s => s - 1); }

  const current = STEPS[step];

  if (current === 'danger') return (
    <DangerStep lang={lang} inDanger={inDanger} onChange={setInDanger} onNext={next} />
  );
  if (current === 'types') return (
    <TypesStep
      lang={lang}
      types={form.types}
      details={form.details}
      onChange={change}
      onApplyDraft={applyDraft}
      onNext={next}
      onBack={back}
    />
  );
  if (current === 'needs') return (
    <NeedsStep lang={lang} needs={form.needs} onChange={change} onNext={next} onBack={back} />
  );
  if (current === 'details') return (
    <DetailsStep lang={lang} form={form} types={form.types} onChange={change} onNext={next} onBack={back} />
  );
  if (current === 'suggestions') return (
    <SuggestionsStep
      lang={lang}
      form={form}
      inDanger={inDanger}
      receiver={receiver}
      onReceiverChange={setReceiver}
      onNext={next}
      onBack={back}
    />
  );
  if (current === 'send') return (
    <SendStep lang={lang} form={form} inDanger={inDanger} receiver={receiver} onSuccess={onSuccess} onBack={back} />
  );

  return null;
}
