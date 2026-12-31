import styled from "styled-components";

const Loader = () => {
  return (
    <StyledWrapper className="absolute z-1000">
      <div className="loader">
        <div className="w-full h-full flex items-center justify-center">
          <svg
            className="logo"
            xmlns="http://www.w3.org/2000/svg"
            width="60"
            height="60"
            viewBox="0 0 24 24"
            fill="#000000"
          >
            <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
              <path d="m8 2l1.88 1.88m4.24 0L16 2M9 7V6a3 3 0 1 1 6 0v1M5 7a3 3 0 1 0 2.2 5.1C9.1 10 12 7 12 7s2.9 3 4.8 5.1A3 3 0 1 0 19 7Zm2.56 5h8.87M7.5 17h9" />
              <path d="M15.5 10.7c.9.9 1.4 2.1 1.5 3.3c0 5.8-5 8-5 8s-5-2.2-5-8c.1-1.2.6-2.4 1.5-3.3" />
            </g>
          </svg>
        </div>
      </div>
    </StyledWrapper>
  );
};

const StyledWrapper = styled.div`
  .loader {
    position: fixed;
    overflow: visible;
    height: 100%;
    width: 100%;
    padding: 20px;
    top: 0;
    left: 0;
    background-color: rgba(0, 0, 0, 0.1);
  }

  .logo {
    fill: none;
    stroke-dasharray: 20px;
    /*<-- Play with this number until it look cool */
    stroke: #ff8c42;
    animation: load 15s infinite linear;
  }

  @keyframes load {
    0% {
      stroke-dashoffset: 0px;
    }

    100% {
      stroke-dashoffset: 200px;
      /* <-- This number should always be 10 times the number up there*/
    }
  }
`;

export default Loader;
