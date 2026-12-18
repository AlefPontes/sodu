import Modal from './Modal';

const HelpModal = ({ closeModal }: { closeModal: () => void }) => {
  return (
    <Modal title="Como funciona o SODU" closeModal={closeModal}>
      <div className="stack">
        <p>
          O Sistema de Orientação e Decisão Universitária ajuda você a comparar
          graduações e universidades públicas no Brasil.
        </p>
        <div>
          <h3>1. Envie o prompt</h3>
          <p>
            Abra a primeira etapa e clique em “Copiar prompt”. Cole tudo em uma
            conversa nova na IA da sua preferência. Para pesquisas de campus e
            ingresso, ative a busca na web.
          </p>
        </div>
        <div>
          <h3>2. Converse até a entrega final</h3>
          <p>
            Responda às perguntas e use os comandos indicados na etapa. A IA
            monta os cursos, as universidades e as análises. Você decide o que
            explorar.
          </p>
        </div>
        <div>
          <h3>3. Traga a resposta para o SODU</h3>
          <p>
            Cole a ficha ou o relatório completo no campo da etapa. Também é
            possível importar um arquivo .md, .yaml ou .yml. O site reconhece os
            dados, mostra uma prévia e permite editar antes de confirmar.
          </p>
        </div>
        <p>
          As informações revisadas entram no próximo prompt. Confira o conteúdo
          antes de compartilhá-lo. A conversa acontece na IA que você escolher.
        </p>
        <div className="callout">
          Já tem o SODU original? Em “Meus dados”, importe o ZIP, o painel YAML
          ou sua ficha de perfil.
        </div>
        <button className="btn primary self-end" onClick={closeModal}>
          Entendi
        </button>
      </div>
    </Modal>
  );
};

export default HelpModal;
