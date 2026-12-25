import React from 'react';
import { Container, Row, Col } from 'reactstrap';
import CenterStage from '../components/auction/CenterStage';
import FranchiseLeaderboard from '../components/auction/FranchiseLeaderboard';
import ItemList from '../components/auction/ItemList';
import ActionBar from '../components/auction/ActionBar';

const Home = () => {
  return (
    <>
      <Container fluid="xl" className="px-3 px-md-4 mt-3">
        <Row className="g-3 align-items-stretch">
          <Col lg="8" xl="8">
            <CenterStage />
          </Col>
          <Col lg="4" xl="4">
            <FranchiseLeaderboard />
          </Col>
        </Row>

        <ItemList />
      </Container>

      <ActionBar />
    </>
  );
};

export default Home;
